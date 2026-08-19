import { useRef, useState } from 'react'
import { CloudRain, Compass, Layers, Maximize, Minus, Plus, X } from 'lucide-react'
import GoogleMapView from './GoogleMapView'
import MapSearchBox from './MapSearchBox'
import MockMap, {
  type MapColorScheme,
  type MapPickTarget,
  type MockMapProps,
  type ViewMode,
} from './MockMap'
import { hasGoogleMapsKey, GOOGLE_MAPS_SATELLITE_MAP_ID } from '@/lib/routing/RoutingService'
import type { LatLng, Place } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Harita bölmesi: API anahtarı varsa Google Maps WebGL, yoksa stilize mock.
 * Sağ alt custom kontrol grubu her iki modda da çalışır.
 */
export default function MapView({
  onCancelPick,
  pickTarget = null,
  onGoTo,
  autocomplete,
  resolvePlace,
  ...props
}: Omit<MockMapProps, 'showTraffic' | 'showRain' | 'zoomSignal' | 'viewMode' | 'colorScheme'> & {
  onCancelPick?: () => void
  onGoTo?: (latLng: LatLng) => void
  autocomplete?: (query: string) => Promise<Place[]>
  resolvePlace?: (place: Place) => Promise<Place>
}) {
  const [showTraffic, setShowTraffic] = useState(false)
  const [showRain, setShowRain] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('2d')
  const [colorScheme, setColorScheme] = useState<MapColorScheme>('DARK')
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

  const COLOR_SCHEMES: { key: MapColorScheme; label: string; title: string }[] = [
    { key: 'LIGHT', label: 'Açık', title: 'Google Maps açık renk şeması' },
    { key: 'DARK', label: 'Koyu', title: 'Google Maps koyu renk şeması' },
    { key: 'FOLLOW_SYSTEM', label: 'Sistem', title: 'Sistem açık/koyu tercihine uy' },
  ]

  const mapProps = { ...props, pickTarget, showTraffic, showRain, viewMode, zoomSignal, colorScheme }
  const pickLabel: Record<NonNullable<MapPickTarget>, string> = {
    origin: 'Haritaya tıkla — başlangıç noktasını seç',
    destination: 'Haritaya tıkla — varış noktasını seç',
  }

  return (
    <div ref={rootRef} className={cn('absolute inset-0 bg-ink-950', pickTarget && 'cursor-crosshair')}>
      {hasGoogleMapsKey ? <GoogleMapView {...mapProps} /> : <MockMap {...mapProps} />}

      {pickTarget && (
        <div
          role="status"
          className="absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-cyan/40 bg-ink-900/95 px-3 py-2 shadow-glow backdrop-blur"
        >
          <span className="whitespace-nowrap text-[13px] font-medium text-cyan">{pickLabel[pickTarget]}</span>
          <button
            type="button"
            onClick={onCancelPick}
            className="rounded-lg p-1 text-faint transition-colors hover:bg-ink-700 hover:text-paper"
            aria-label="Seçimi iptal et"
            title="Vazgeç"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* mod seçici + konum arama — sol üstte */}
      <div className="absolute left-4 top-4 z-20 flex w-[min(22rem,calc(100%-5.5rem))] flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <div
            role="radiogroup"
            aria-label="Harita görünüm modu"
            className="flex w-fit overflow-hidden rounded-xl border border-ink-700 bg-ink-900/90 backdrop-blur"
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
          {hasGoogleMapsKey && (
            <div
              role="radiogroup"
              aria-label="Harita renk teması"
              className="flex w-fit overflow-hidden rounded-xl border border-ink-700 bg-ink-900/90 backdrop-blur"
            >
              {COLOR_SCHEMES.map((m) => {
                const active = colorScheme === m.key
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={m.title}
                    onClick={() => setColorScheme(m.key)}
                    className={cn(
                      'px-3 py-2 text-[12px] font-semibold transition-colors',
                      active ? 'bg-cyan text-ink-950' : 'text-mist hover:bg-ink-800 hover:text-paper',
                    )}
                  >
                    {m.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
        {onGoTo && autocomplete && !pickTarget && (
          <MapSearchBox onGoTo={onGoTo} autocomplete={autocomplete} resolvePlace={resolvePlace} />
        )}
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
