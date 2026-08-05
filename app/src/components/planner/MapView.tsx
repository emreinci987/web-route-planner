import { useRef, useState } from 'react'
import { CloudRain, Compass, Layers, Maximize, Minus, Plus } from 'lucide-react'
import GoogleMapView from './GoogleMapView'
import MockMap, { type MockMapProps, type ViewMode } from './MockMap'
import { hasGoogleMapsKey, GOOGLE_MAPS_SATELLITE_MAP_ID } from '@/lib/routing/RoutingService'
import { cn } from '@/lib/utils'

/**
 * Harita bölmesi: API anahtarı varsa Google Maps WebGL, yoksa stilize mock.
 * Sağ alt custom kontrol grubu her iki modda da çalışır.
 */
export default function MapView(props: Omit<MockMapProps, 'showTraffic' | 'showRain' | 'zoomSignal' | 'viewMode'>) {
  const [showTraffic, setShowTraffic] = useState(false)
  const [showRain, setShowRain] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('2d')
  const [zoomSignal, setZoomSignal] = useState<{ delta: number; nonce: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const zoomBy = (delta: number) => setZoomSignal((s) => ({ delta, nonce: (s?.nonce ?? 0) + 1 }))

  const fullscreen = () => {
    const el = rootRef.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }

  const ctrlBtn =
    'flex h-9 w-9 items-center justify-center text-mist transition-colors hover:bg-ink-700 hover:text-paper'

  const satelliteAvailable = !hasGoogleMapsKey || GOOGLE_MAPS_SATELLITE_MAP_ID.length > 0
  const VIEW_MODES: { key: ViewMode; label: string; title: string; disabled?: boolean }[] = [
    { key: '2d', label: '2D', title: 'Düz yol haritası' },
    { key: '3d-vector', label: '3D', title: 'Vektör 3D: tilt + döndürme' },
    {
      key: '3d-satellite',
      label: 'Uydu',
      title: satelliteAvailable
        ? 'Uydu dokulu 3D (photorealistic)'
        : 'Devre dışı — Cloud Console’dan Hybrid vector Map ID üretip .env’e ekle',
      disabled: !satelliteAvailable,
    },
  ]

  return (
    <div ref={rootRef} className="absolute inset-0 bg-ink-950">
      {hasGoogleMapsKey ? (
        <GoogleMapView {...props} showTraffic={showTraffic} showRain={showRain} viewMode={viewMode} zoomSignal={zoomSignal} />
      ) : (
        <MockMap {...props} showTraffic={showTraffic} showRain={showRain} viewMode={viewMode} zoomSignal={zoomSignal} />
      )}

      {/* mod seçici — sol üstte */}
      <div
        role="radiogroup"
        aria-label="Harita görünüm modu"
        className="absolute left-4 top-4 z-20 flex overflow-hidden rounded-xl border border-ink-700 bg-ink-900/90 backdrop-blur"
      >
        {VIEW_MODES.map((m) => {
          const active = viewMode === m.key
          return (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={m.disabled}
              title={m.title}
              onClick={() => setViewMode(m.key)}
              className={cn(
                'px-3 py-2 text-[12px] font-semibold transition-colors',
                active
                  ? 'bg-cyan text-ink-950'
                  : m.disabled
                    ? 'cursor-not-allowed text-faint/40'
                    : 'text-mist hover:bg-ink-800 hover:text-paper',
              )}
            >
              {m.label}
            </button>
          )
        })}
      </div>

      {/* kontrol grubu */}
      <div className="absolute bottom-4 right-4 z-20 flex flex-col divide-y divide-ink-700 overflow-hidden rounded-xl border border-ink-700 bg-ink-900/90 backdrop-blur">
        <button type="button" className={ctrlBtn} onClick={() => zoomBy(1)} aria-label="Yakınlaştır">
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" className={ctrlBtn} onClick={() => zoomBy(-1)} aria-label="Uzaklaştır">
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={cn(ctrlBtn, showTraffic && 'text-amber')}
          onClick={() => setShowTraffic((v) => !v)}
          aria-label="Trafik katmanını aç/kapat"
          title="Trafik katmanı"
        >
          <Layers className="h-4 w-4" />
        </button>
        {hasGoogleMapsKey && (
          <button
            type="button"
            className={cn(ctrlBtn, showRain && 'text-cyan')}
            onClick={() => setShowRain((v) => !v)}
            aria-label="Yağmur radarını aç/kapat"
            title="Yağmur radarı"
          >
            <CloudRain className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          className={ctrlBtn}
          onClick={() => {
            setViewMode('2d')
            setZoomSignal((s) => ({ delta: 0, nonce: (s?.nonce ?? 0) + 1 }))
          }}
          aria-label="Kuzeye hizala ve sıfırla"
          title="Pusula / sıfırla"
        >
          <Compass className="h-4 w-4" />
        </button>
        <button type="button" className={ctrlBtn} onClick={fullscreen} aria-label="Tam ekran">
          <Maximize className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
