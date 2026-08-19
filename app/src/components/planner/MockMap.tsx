import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { motion } from 'framer-motion'
import { decodePolyline, boundsOf } from '@/lib/geo'
import type { LatLng, Place, RouteAlternative } from '@/lib/types'
import { routeColor } from './RouteCard'

const ISTANBUL = { minLat: 40.9, maxLat: 41.2, minLng: 28.62, maxLng: 29.38 }
const VW = 1000
const VH = 640

interface Projected {
  x: number
  y: number
}

function makeUnprojector(bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }) {
  const cosLat = Math.cos((((bounds.minLat + bounds.maxLat) / 2) * Math.PI) / 180)
  const spanX = Math.max(1e-6, (bounds.maxLng - bounds.minLng) * cosLat)
  const spanY = Math.max(1e-6, bounds.maxLat - bounds.minLat)
  const scale = Math.min(VW / spanX, VH / spanY) * 0.82
  const cx = ((bounds.minLng + bounds.maxLng) / 2) * cosLat
  const cy = (bounds.minLat + bounds.maxLat) / 2
  return (p: Projected): LatLng => ({
    lng: ((p.x - VW / 2) / scale + cx) / cosLat,
    lat: cy - (p.y - VH / 2) / scale,
  })
}

function latLngFromSvgClick(
  e: MouseEvent<SVGSVGElement>,
  unproject: (p: Projected) => LatLng,
  viewBox: string,
): LatLng {
  const svg = e.currentTarget
  const rect = svg.getBoundingClientRect()
  const parts = viewBox.split(/\s+/).map(Number)
  const vx = parts[0] ?? 0
  const vy = parts[1] ?? 0
  const vw = parts[2] ?? VW
  const vh = parts[3] ?? VH
  if (rect.width < 1 || rect.height < 1) {
    return unproject({ x: vx + vw / 2, y: vy + vh / 2 })
  }
  const nx = (e.clientX - rect.left) / rect.width
  const ny = (e.clientY - rect.top) / rect.height
  return unproject({ x: vx + nx * vw, y: vy + ny * vh })
}

function makeProjector(bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number }) {
  const cosLat = Math.cos((((bounds.minLat + bounds.maxLat) / 2) * Math.PI) / 180)
  const spanX = Math.max(1e-6, (bounds.maxLng - bounds.minLng) * cosLat)
  const spanY = Math.max(1e-6, bounds.maxLat - bounds.minLat)
  const scale = Math.min(VW / spanX, VH / spanY) * 0.82
  const cx = ((bounds.minLng + bounds.maxLng) / 2) * cosLat
  const cy = (bounds.minLat + bounds.maxLat) / 2
  return (p: LatLng): Projected => ({
    x: VW / 2 + (p.lng * cosLat - cx) * scale,
    y: VH / 2 - (p.lat - cy) * scale,
  })
}

const TRAFFIC_COLORS = { free: '#34D399', moderate: '#FBBF24', heavy: '#F87171' } as const

export type ViewMode = '2d' | '3d-vector' | '3d-satellite'
export type MapColorScheme = 'DARK' | 'LIGHT' | 'FOLLOW_SYSTEM'
export type MapPickTarget = 'origin' | 'destination'

export interface MockMapProps {
  origin: Place | null
  destination: Place | null
  routes: RouteAlternative[]
  selectedRouteId: string | null
  hoveredRouteId: string | null
  onSelectRoute: (routeId: string) => void
  onHoverRoute: (routeId: string | null) => void
  focusPoint: { latLng: LatLng; nonce: number } | null
  showTraffic: boolean
  /** Yağmur radarı katmanı — şimdilik yalnızca GoogleMapView uygular */
  showRain: boolean
  zoomSignal: { delta: number; nonce: number } | null
  /** 2D düz / 3D vektör (tilt+heading) / 3D uydu (photorealistic) */
  viewMode: ViewMode
  /** Google Maps JS `colorScheme` — yalnızca GoogleMapView uygular */
  colorScheme?: MapColorScheme
  loading: boolean
  pickTarget?: MapPickTarget | null
  onMapPick?: (latLng: LatLng) => void
  onMarkerDrag?: (target: MapPickTarget, latLng: LatLng) => void
}

/**
 * API anahtarı yokken kullanılan stilize mock harita:
 * koyu zemin + grid, rota polyline'ları, A/B marker'ları.
 */
export default function MockMap({
  origin,
  destination,
  routes,
  selectedRouteId,
  hoveredRouteId,
  onSelectRoute,
  onHoverRoute,
  focusPoint,
  showTraffic,
  zoomSignal,
  viewMode,
  loading,
  pickTarget = null,
  onMapPick,
}: MockMapProps) {
  const [zoom, setZoom] = useState(1)
  const [centerOverride, setCenterOverride] = useState<LatLng | null>(null)
  const [tooltip, setTooltip] = useState<{ role: string; name: string; at: Projected } | null>(null)
  const [hintDismissed, setHintDismissed] = useState(
    () => globalThis.localStorage?.getItem('yz-map-hint-seen') === '1',
  )
  const lastFocusNonce = useRef(0)
  const lastZoomNonce = useRef(0)

  const decoded = useMemo(() => routes.map((r) => decodePolyline(r.polyline)), [routes])

  const bounds = useMemo(() => {
    const pts: LatLng[] = []
    for (const path of decoded) pts.push(...path)
    // Pin seçiminde zoom kilitli kalsın diye origin/destination bounds'a girmez;
    // rota gelince güzergâh sığdırılır.
    const b = boundsOf(pts)
    if (!b) return ISTANBUL
    const spanLat = Math.max(0.02, b.maxLat - b.minLat)
    const spanLng = Math.max(0.02, b.maxLng - b.minLng)
    const pad = 0.12
    return {
      minLat: b.minLat - spanLat * pad,
      maxLat: b.minLat + spanLat * (1 + pad),
      minLng: b.minLng - spanLng * pad,
      maxLng: b.minLng + spanLng * (1 + pad),
    }
  }, [decoded])

  const project = useMemo(() => makeProjector(bounds), [bounds])
  const unproject = useMemo(() => makeUnprojector(bounds), [bounds])

  // zoom / focus sinyalleri
  useEffect(() => {
    if (zoomSignal && zoomSignal.nonce !== lastZoomNonce.current) {
      lastZoomNonce.current = zoomSignal.nonce
      if (zoomSignal.delta === 0) {
        setZoom(1)
        setCenterOverride(null)
      } else {
        setZoom((z) => Math.min(3.2, Math.max(0.7, z * (zoomSignal.delta > 0 ? 1.35 : 1 / 1.35))))
      }
    }
  }, [zoomSignal])

  useEffect(() => {
    if (focusPoint && focusPoint.nonce !== lastFocusNonce.current) {
      lastFocusNonce.current = focusPoint.nonce
      setCenterOverride(focusPoint.latLng)
      setZoom(2.2)
    }
  }, [focusPoint])

  // rotalar gelince override'ı sıfırla; pin seçiminde routes [] olur, zoom'a dokunma
  useEffect(() => {
    if (routes.length === 0) return
    setCenterOverride(null)
    setZoom(1)
  }, [routes])

  // viewBox hesapla (zoom + center override)
  const viewBox = useMemo(() => {
    if (!centerOverride || zoom === 1) {
      const w = VW / zoom
      const h = VH / zoom
      const cx = VW / 2 + (centerOverride ? 0 : 0)
      return `${cx - w / 2} ${VH / 2 - h / 2} ${w} ${h}`
    }
    const p = project(centerOverride)
    const w = VW / zoom
    const h = VH / zoom
    return `${p.x - w / 2} ${p.y - h / 2} ${w} ${h}`
  }, [zoom, centerOverride, project])

  const toPath = (pts: Projected[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  const selectedIdx = routes.findIndex((r) => r.id === selectedRouteId)

  // trafik katmanı: seçili rotayı adım bazlı renkli segmentlere böl
  const trafficSegments = useMemo(() => {
    if (!showTraffic || selectedIdx < 0) return []
    const route = routes[selectedIdx]!
    const path = decoded[selectedIdx]!
    if (path.length < 2) return []
    const segs: { d: string; color: string }[] = []
    const nearestIdx = (ll: LatLng) => {
      let best = 0
      let bd = Infinity
      path.forEach((p, i) => {
        const d = (p.lat - ll.lat) ** 2 + (p.lng - ll.lng) ** 2
        if (d < bd) {
          bd = d
          best = i
        }
      })
      return best
    }
    const usable = route.steps.filter((s) => s.distanceM > 0)
    let prev = 0
    for (const step of usable) {
      const next = Math.min(path.length - 1, Math.max(prev + 1, nearestIdx(step.latLng)))
      const slice = path.slice(prev, next + 1).map(project)
      if (slice.length >= 2) segs.push({ d: toPath(slice), color: TRAFFIC_COLORS[step.traffic] })
      prev = next
    }
    return segs
  }, [showTraffic, selectedIdx, routes, decoded, project])

  const originAt = origin?.latLng ? project(origin.latLng) : null
  const destAt = destination?.latLng ? project(destination.latLng) : null
  const showHint = !hintDismissed && routes.length === 0 && !loading && !pickTarget

  return (
    <div
      className="absolute inset-0 overflow-hidden bg-ink-950"
      style={{
        transform:
          viewMode === '3d-vector'
            ? 'perspective(1100px) rotateX(34deg) scale(1.25)'
            : viewMode === '3d-satellite'
              ? 'perspective(1200px) rotateX(44deg) scale(1.32)'
              : 'none',
        transformOrigin: '50% 65%',
        transition: 'transform 500ms cubic-bezier(0.22,1,0.36,1)',
      }}
    >
      <div className="absolute inset-0 bg-map-grid opacity-70" aria-hidden="true" />
      <svg
        viewBox={viewBox}
        className={pickTarget ? 'absolute inset-0 h-full w-full cursor-crosshair' : 'absolute inset-0 h-full w-full'}
        preserveAspectRatio="xMidYMid slice"
        role="application"
        aria-label="Rota haritası (stilize önizleme)"
        onClick={(e) => {
          if (pickTarget && onMapPick) {
            onMapPick(latLngFromSvgClick(e, unproject, viewBox))
            return
          }
          setTooltip(null)
        }}
      >
        {/* rota polyline'ları */}
        {routes.map((route, i) => {
          const pts = decoded[i]!.map(project)
          const d = toPath(pts)
          const isSelected = route.id === selectedRouteId
          const isHovered = route.id === hoveredRouteId
          const dimmed = (hoveredRouteId !== null || selectedRouteId !== null) && !isSelected && !isHovered
          const color = routeColor(i)
          return (
            <g key={route.id}>
              {(isSelected || isHovered) && (
                <path d={d} fill="none" stroke={color} strokeWidth="14" strokeOpacity="0.22" strokeLinecap="round" />
              )}
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 6 : isHovered ? 6 : 4}
                strokeOpacity={dimmed ? 0.35 : isSelected ? 1 : 0.55}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ transition: 'stroke-opacity 200ms, stroke-width 200ms', cursor: 'pointer' }}
                onClick={(e) => {
                  if (pickTarget) return
                  e.stopPropagation()
                  onSelectRoute(route.id)
                }}
                onMouseEnter={() => onHoverRoute(route.id)}
                onMouseLeave={() => onHoverRoute(null)}
              />
              {isSelected && (
                <path
                  d={d}
                  fill="none"
                  stroke="#EEF3FB"
                  strokeWidth="2"
                  strokeDasharray="4 26"
                  strokeOpacity="0.7"
                  className="animate-route-flow"
                  pointerEvents="none"
                />
              )}
            </g>
          )
        })}

        {/* trafik katmanı segmentleri */}
        {trafficSegments.map((seg, i) => (
          <path
            key={i}
            d={seg.d}
            fill="none"
            stroke={seg.color}
            strokeWidth="7"
            strokeOpacity="0.5"
            strokeLinecap="round"
            pointerEvents="none"
          />
        ))}

        {/* marker'lar */}
        {originAt && (
          <g
            transform={`translate(${originAt.x} ${originAt.y})`}
            onClick={(e) => {
              if (pickTarget) return
              e.stopPropagation()
              setTooltip({ role: 'Başlangıç', name: origin!.name, at: originAt })
            }}
            className="cursor-pointer"
          >
            <circle r="16" fill="#22D3EE" fillOpacity="0.18" className="animate-pulse-ring" style={{ transformOrigin: '0 0' }} />
            <motion.circle
              r="9"
              fill="#070B14"
              stroke="#22D3EE"
              strokeWidth="3.5"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', bounce: 0.6 }}
            />
          </g>
        )}
        {destAt && (
          <g
            transform={`translate(${destAt.x} ${destAt.y})`}
            onClick={(e) => {
              if (pickTarget) return
              e.stopPropagation()
              setTooltip({ role: 'Varış', name: destination!.name, at: destAt })
            }}
            className="cursor-pointer"
          >
            <motion.g initial={{ y: -26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', bounce: 0.55 }}>
              <path d="M 0 0 C -9 -8 -11 -14 -11 -19 A 11 11 0 1 1 11 -19 C 11 -14 9 -8 0 0 Z" fill="#34D399" stroke="#070B14" strokeWidth="1.5" transform="translate(0 -2)" />
              <circle cy="-21" r="4" fill="#070B14" />
            </motion.g>
          </g>
        )}

        {/* marker tooltip */}
        {tooltip && (
          <g transform={`translate(${tooltip.at.x} ${tooltip.at.y - 34})`} pointerEvents="none">
            <rect x="-70" y="-24" width="140" height="30" rx="8" fill="#0B1220" stroke="#1B2740" />
            <text textAnchor="middle" y="-12" fill="#5B6B85" fontSize="9" fontFamily="inherit">
              {tooltip.role}
            </text>
            <text textAnchor="middle" y="0" fill="#EEF3FB" fontSize="11" fontWeight="600" fontFamily="inherit">
              {tooltip.name.length > 18 ? `${tooltip.name.slice(0, 18)}…` : tooltip.name}
            </text>
          </g>
        )}
      </svg>

      {/* boş durum "buradan başla" ipucu */}
      {showHint && (
        <button
          type="button"
          onClick={() => {
            setHintDismissed(true)
            try {
              globalThis.localStorage?.setItem('yz-map-hint-seen', '1')
            } catch {
              /* yoksay */
            }
          }}
          className="absolute left-1/2 top-1/3 -translate-x-1/2 rounded-full border border-cyan/40 bg-ink-900/90 px-4 py-2 text-[13px] font-medium text-cyan shadow-glow backdrop-blur"
        >
          <span className="relative mr-2 inline-flex h-2 w-2">
            <span className="absolute h-full w-full rounded-full bg-cyan opacity-70 animate-pulse-ring" />
            <span className="relative h-2 w-2 rounded-full bg-cyan" />
          </span>
          Buradan başla — iki nokta gir
        </button>
      )}

      {/* mock rozeti */}
      <span className="absolute bottom-3 left-3 rounded-md border border-ink-700 bg-ink-950/80 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-faint backdrop-blur">
        Önizleme haritası · API anahtarı eklenince Google Maps devreye girer
      </span>
    </div>
  )
}
