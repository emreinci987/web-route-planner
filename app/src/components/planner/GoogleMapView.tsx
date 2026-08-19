/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps'
import { decodePolyline } from '@/lib/geo'
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID, GOOGLE_MAPS_SATELLITE_MAP_ID } from '@/lib/routing/RoutingService'
import { getRadarTileTemplate } from '@/lib/weather/weatherService'
import type { LatLng } from '@/lib/types'
import { routeColor } from './RouteCard'
import type { MockMapProps } from './MockMap'

/** Rota polyline'ları — imperative (google.maps.Polyline) */
function RoutePolylines({
  routes,
  selectedRouteId,
  hoveredRouteId,
  onSelectRoute,
  onHoverRoute,
  pickTarget,
  onMapPick,
}: Pick<
  MockMapProps,
  'routes' | 'selectedRouteId' | 'hoveredRouteId' | 'onSelectRoute' | 'onHoverRoute' | 'pickTarget' | 'onMapPick'
>) {
  const map = useMap()
  const polylinesRef = useRef<google.maps.Polyline[]>([])

  useEffect(() => {
    if (!map) return
    polylinesRef.current.forEach((p) => p.setMap(null))
    polylinesRef.current = []
    const created: google.maps.Polyline[] = []
    routes.forEach((route, i) => {
      const isSelected = route.id === selectedRouteId
      const isHovered = route.id === hoveredRouteId
      const dimmed = (hoveredRouteId || selectedRouteId) && !isSelected && !isHovered
      const path = decodePolyline(route.polyline)
      // glow alt katmanı
      if (isSelected || isHovered) {
        const glow = new google.maps.Polyline({
          path,
          map,
          strokeColor: routeColor(i),
          strokeOpacity: 0.22,
          strokeWeight: 14,
          clickable: false,
          zIndex: 1,
        })
        created.push(glow)
      }
      const line = new google.maps.Polyline({
        path,
        map,
        strokeColor: routeColor(i),
        strokeOpacity: dimmed ? 0.35 : isSelected ? 1 : 0.55,
        strokeWeight: isSelected || isHovered ? 7 : 4,
        zIndex: isSelected ? 3 : 2,
      })
      line.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (pickTarget && onMapPick && e.latLng) {
          onMapPick({ lat: e.latLng.lat(), lng: e.latLng.lng() })
          return
        }
        onSelectRoute(route.id)
      })
      line.addListener('mouseover', () => onHoverRoute(route.id))
      line.addListener('mouseout', () => onHoverRoute(null))
      created.push(line)
    })
    polylinesRef.current = created
    return () => created.forEach((p) => p.setMap(null))
  }, [map, routes, selectedRouteId, hoveredRouteId, onSelectRoute, onHoverRoute, pickTarget, onMapPick])

  return null
}

/** viewport yönetimi: fitBounds + focus fly-to + trafik katmanı + yağmur radarı + zoom + 2D/3D mod */
function MapController({
  origin,
  destination,
  routes,
  focusPoint,
  showTraffic,
  showRain,
  viewMode,
  zoomSignal,
}: Pick<
  MockMapProps,
  | 'origin'
  | 'destination'
  | 'routes'
  | 'focusPoint'
  | 'showTraffic'
  | 'showRain'
  | 'viewMode'
  | 'zoomSignal'
>) {
  const map = useMap()
  const trafficRef = useRef<google.maps.TrafficLayer | null>(null)
  const rainRef = useRef<google.maps.ImageMapType | null>(null)
  const lastFocusNonce = useRef(0)
  const lastZoomNonce = useRef(0)
  const lastMapTypeId = useRef<string | null>(null)

  const fitCamera = (includePins: boolean) => {
    if (!map) return
    const pts: LatLng[] = []
    for (const r of routes) pts.push(...decodePolyline(r.polyline))
    if (includePins) {
      if (origin?.latLng) pts.push(origin.latLng)
      if (destination?.latLng) pts.push(destination.latLng)
    }
    if (pts.length === 0) return
    const bounds = new google.maps.LatLngBounds()
    pts.forEach((p) => bounds.extend(p))
    map.fitBounds(bounds, 72)
  }

  useEffect(() => {
    if (!map) return
    // Pin seçimi routes'u [] yapar; pin'e sığdırma yakın zoom yapmasın.
    fitCamera(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, routes])

  useEffect(() => {
    if (!map || !focusPoint || focusPoint.nonce === lastFocusNonce.current) return
    lastFocusNonce.current = focusPoint.nonce
    map.panTo(focusPoint.latLng)
    map.setZoom(15)
  }, [map, focusPoint])

  // zoom +/- ve pusula-sıfırla (delta 0)
  useEffect(() => {
    if (!map || !zoomSignal || zoomSignal.nonce === lastZoomNonce.current) return
    lastZoomNonce.current = zoomSignal.nonce
    if (zoomSignal.delta === 0) {
      map.setHeading(0)
      map.setTilt(0)
      fitCamera(true)
    } else {
      map.setZoom((map.getZoom() ?? 11) + zoomSignal.delta)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, zoomSignal])

  useEffect(() => {
    if (!map) return
    if (showTraffic && !trafficRef.current) {
      trafficRef.current = new google.maps.TrafficLayer()
      trafficRef.current.setMap(map)
    } else if (!showTraffic && trafficRef.current) {
      trafficRef.current.setMap(null)
      trafficRef.current = null
    }
  }, [map, showTraffic])

  // yağmur radarı katmanı (RainViewer tile overlay, ~10 dk'da bir yenilenir)
  useEffect(() => {
    if (!map) return
    let cancelled = false

    const removeRainLayer = () => {
      if (!rainRef.current) return
      const overlays = map.overlayMapTypes
      for (let i = 0; i < overlays.getLength(); i++) {
        if (overlays.getAt(i) === rainRef.current) {
          overlays.removeAt(i)
          break
        }
      }
      rainRef.current = null
    }
    const addRainLayer = async (forceRefresh: boolean) => {
      const template = await getRadarTileTemplate(forceRefresh)
      if (cancelled || !template) return
      removeRainLayer()
      // RainViewer ~z13'ün üstünü desteklemiyor; tile URL'sini z=12'ye clamp'le
      // ve x/y'yi buna göre ölçekle. Google Maps yakın zoomda hâlâ yüksek
      // çözünürlük ister ama her tile, z=12 tile'ının relevant bölümü olur.
      const RAIN_MAX_ZOOM = 12
      const layer = new google.maps.ImageMapType({
        getTileUrl: (coord: google.maps.Point, zoom: number) => {
          const sourceZ = Math.min(RAIN_MAX_ZOOM, zoom)
          const scale = 1 << (zoom - sourceZ)
          const xAtSourceZ = Math.floor(
            (((coord.x % (1 << zoom)) + (1 << zoom)) % (1 << zoom)) / scale,
          )
          const yAtSourceZ = Math.floor(coord.y / scale)
          if (yAtSourceZ < 0 || yAtSourceZ >= 1 << sourceZ) return ''
          return template
            .replace('{x}', String(xAtSourceZ))
            .replace('{y}', String(yAtSourceZ))
            .replace('{z}', String(sourceZ))
        },
        tileSize: new google.maps.Size(256, 256),
        opacity: 0.6,
        name: 'rain-radar',
        maxZoom: RAIN_MAX_ZOOM,
      })
      rainRef.current = layer
      map.overlayMapTypes.push(layer)
    }

    if (!showRain) {
      removeRainLayer()
      return
    }
    void addRainLayer(false)
    const interval = window.setInterval(() => void addRainLayer(true), 10 * 60 * 1000)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      removeRainLayer()
    }
  }, [map, showRain])

  // 2D / 3D vektör / 3D uydu — tilt + heading + mapTypeId yönetimi
  useEffect(() => {
    if (!map) return
    const is3d = viewMode !== '2d'
    const targetTypeId =
      viewMode === '3d-satellite'
        ? google.maps.MapTypeId.HYBRID
        : google.maps.MapTypeId.ROADMAP

    // Cloud Console'dan vector Map ID set edilmişse setMapTypeId no-op olur;
    // bu durumda '3d-satellite' gerçek uydu dokusu yerine vector style'da kalır.
    // Photorealistic 3D uydu için Map Style'ı "Hybrid" tabanlı vector Map ID üret.
    if (lastMapTypeId.current !== targetTypeId) {
      map.setMapTypeId(targetTypeId)
      lastMapTypeId.current = targetTypeId
    }
    map.setTilt(is3d ? (viewMode === '3d-satellite' ? 60 : 60) : 0)
    // 3D moduna geçişte heading 0 (kuzey); kullanıcı sonrasında sürükleyip döndürebilir
    if (is3d) map.setHeading(0)
    // gestureHandling'i 3D'de cooperative yap → kullanıcı drag ile döndürür
    map.setOptions({
      gestureHandling: is3d ? 'cooperative' : 'greedy',
      disableDefaultUI: true,
    })
  }, [map, viewMode])

  return null
}

function latLngFromEvent(e: { detail?: { latLng?: LatLng | null }; latLng?: google.maps.LatLng | LatLng | null }): LatLng | null {
  const d = e.detail?.latLng
  if (d && typeof d.lat === 'number' && typeof d.lng === 'number') return d
  const ll = e.latLng
  if (!ll) return null
  if (typeof (ll as google.maps.LatLng).lat === 'function') {
    const g = ll as google.maps.LatLng
    return { lat: g.lat(), lng: g.lng() }
  }
  const lit = ll as LatLng
  if (typeof lit.lat === 'number') return lit
  return null
}

function MapInner(props: MockMapProps) {
  const [activeInfo, setActiveInfo] = useState<'origin' | 'destination' | null>(null)
  const center = useMemo(() => ({ lat: 41.02, lng: 29.0 }), [])
  const colorScheme = props.colorScheme ?? ColorScheme.DARK
  // Uydu modunda + satellite Map ID varsa ona geç; yoksa vector ID ile kalır
  const activeMapId =
    props.viewMode === '3d-satellite' && GOOGLE_MAPS_SATELLITE_MAP_ID
      ? GOOGLE_MAPS_SATELLITE_MAP_ID
      : GOOGLE_MAPS_MAP_ID

  return (
    <GoogleMap
      /* colorScheme yalnızca init'te geçerli — şema veya Map ID değişince yeniden mount */
      key={`${activeMapId || 'default'}-${colorScheme}`}
      defaultCenter={center}
      defaultZoom={11}
      mapId={activeMapId || undefined}
      colorScheme={colorScheme}
      gestureHandling="greedy"
      disableDefaultUI
      zoomControl={false}
      className={props.pickTarget ? 'absolute inset-0 cursor-crosshair' : 'absolute inset-0'}
      onClick={(e) => {
        if (!props.pickTarget || !props.onMapPick) return
        const ll = latLngFromEvent(e)
        if (ll) props.onMapPick(ll)
      }}
    >
      <RoutePolylines
        routes={props.routes}
        selectedRouteId={props.selectedRouteId}
        hoveredRouteId={props.hoveredRouteId}
        onSelectRoute={props.onSelectRoute}
        onHoverRoute={props.onHoverRoute}
        pickTarget={props.pickTarget}
        onMapPick={props.onMapPick}
      />
      <MapController
        origin={props.origin}
        destination={props.destination}
        routes={props.routes}
        focusPoint={props.focusPoint}
        showTraffic={props.showTraffic}
        showRain={props.showRain}
        viewMode={props.viewMode}
        zoomSignal={props.zoomSignal}
      />

      {props.origin?.latLng && (
        <AdvancedMarker
          position={props.origin.latLng}
          draggable
          onClick={() => setActiveInfo('origin')}
          onDragEnd={(e) => {
            const ll = latLngFromEvent(e)
            if (ll) props.onMarkerDrag?.('origin', ll)
          }}
        >
          <div className="flex flex-col items-center">
            {activeInfo === 'origin' && (
              <div className="mb-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-center shadow-xl">
                <div className="text-[10px] text-faint">Başlangıç</div>
                <div className="text-[12px] font-semibold text-paper">{props.origin.name}</div>
              </div>
            )}
            <div className="h-4 w-4 rounded-full border-[3.5px] border-cyan bg-ink-950 shadow-[0_0_12px_rgba(34,211,238,0.7)]" />
          </div>
        </AdvancedMarker>
      )}
      {props.destination?.latLng && (
        <AdvancedMarker
          position={props.destination.latLng}
          draggable
          onClick={() => setActiveInfo('destination')}
          onDragEnd={(e) => {
            const ll = latLngFromEvent(e)
            if (ll) props.onMarkerDrag?.('destination', ll)
          }}
        >
          <div className="flex flex-col items-center">
            {activeInfo === 'destination' && (
              <div className="mb-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-center shadow-xl">
                <div className="text-[10px] text-faint">Varış</div>
                <div className="text-[12px] font-semibold text-paper">{props.destination.name}</div>
              </div>
            )}
            <svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true">
              <path
                d="M13 34C6 25 2 19 2 12.5A11 11 0 1 1 24 12.5C24 19 20 25 13 34Z"
                fill="#34D399"
                stroke="#070B14"
                strokeWidth="1.5"
              />
              <circle cx="13" cy="12.5" r="4" fill="#070B14" />
            </svg>
          </div>
        </AdvancedMarker>
      )}
    </GoogleMap>
  )
}

/** Google Maps WebGL vektör harita (API anahtarı varken) */
export default function GoogleMapView(props: MockMapProps) {
  return (
    <div className="absolute inset-0">
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="tr" region="TR">
        <MapInner {...props} />
      </APIProvider>
    </div>
  )
}
