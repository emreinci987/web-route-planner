/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps'
import { decodePolyline } from '@/lib/geo'
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID } from '@/lib/routing/RoutingService'
import type { LatLng } from '@/lib/types'
import { routeColor } from './RouteCard'
import type { MockMapProps } from './MockMap'

/** Map ID yoksa klasik koyu stil (design.md §9 renkleri) */
const DARK_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0B1220' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9AA8C0' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0B1220' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#070B14' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#0D1B2A' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1B2740' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#111A2E' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#243356' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#111A2E' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
]

/** Rota polyline'ları — imperative (google.maps.Polyline) */
function RoutePolylines({
  routes,
  selectedRouteId,
  hoveredRouteId,
  onSelectRoute,
  onHoverRoute,
}: Pick<
  MockMapProps,
  'routes' | 'selectedRouteId' | 'hoveredRouteId' | 'onSelectRoute' | 'onHoverRoute'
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
      line.addListener('click', () => onSelectRoute(route.id))
      line.addListener('mouseover', () => onHoverRoute(route.id))
      line.addListener('mouseout', () => onHoverRoute(null))
      created.push(line)
    })
    polylinesRef.current = created
    return () => created.forEach((p) => p.setMap(null))
  }, [map, routes, selectedRouteId, hoveredRouteId, onSelectRoute, onHoverRoute])

  return null
}

/** viewport yönetimi: fitBounds + focus fly-to + trafik katmanı + tilt */
function MapController({
  origin,
  destination,
  routes,
  focusPoint,
  showTraffic,
  tilt,
}: Pick<MockMapProps, 'origin' | 'destination' | 'routes' | 'focusPoint' | 'showTraffic' | 'tilt'>) {
  const map = useMap()
  const trafficRef = useRef<google.maps.TrafficLayer | null>(null)
  const lastFocusNonce = useRef(0)

  useEffect(() => {
    if (!map) return
    const pts: LatLng[] = []
    for (const r of routes) pts.push(...decodePolyline(r.polyline))
    if (origin?.latLng) pts.push(origin.latLng)
    if (destination?.latLng) pts.push(destination.latLng)
    if (pts.length === 0) return
    const bounds = new google.maps.LatLngBounds()
    pts.forEach((p) => bounds.extend(p))
    map.fitBounds(bounds, 72)
  }, [map, routes, origin, destination])

  useEffect(() => {
    if (!map || !focusPoint || focusPoint.nonce === lastFocusNonce.current) return
    lastFocusNonce.current = focusPoint.nonce
    map.panTo(focusPoint.latLng)
    map.setZoom(15)
  }, [map, focusPoint])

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

  useEffect(() => {
    if (!map) return
    map.setTilt(tilt ? 45 : 0)
  }, [map, tilt])

  return null
}

function MapInner(props: MockMapProps) {
  const [activeInfo, setActiveInfo] = useState<'origin' | 'destination' | null>(null)
  const center = useMemo(() => ({ lat: 41.02, lng: 29.0 }), [])

  return (
    <GoogleMap
      defaultCenter={center}
      defaultZoom={11}
      mapId={GOOGLE_MAPS_MAP_ID || undefined}
      styles={GOOGLE_MAPS_MAP_ID ? undefined : DARK_STYLES}
      gestureHandling="greedy"
      disableDefaultUI
      zoomControl={false}
      className="absolute inset-0"
    >
      <RoutePolylines
        routes={props.routes}
        selectedRouteId={props.selectedRouteId}
        hoveredRouteId={props.hoveredRouteId}
        onSelectRoute={props.onSelectRoute}
        onHoverRoute={props.onHoverRoute}
      />
      <MapController
        origin={props.origin}
        destination={props.destination}
        routes={props.routes}
        focusPoint={props.focusPoint}
        showTraffic={props.showTraffic}
        tilt={props.tilt}
      />

      {props.origin?.latLng && (
        <AdvancedMarker position={props.origin.latLng} onClick={() => setActiveInfo('origin')}>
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
        <AdvancedMarker position={props.destination.latLng} onClick={() => setActiveInfo('destination')}>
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
