import { useRef, useState } from 'react'
import { Box, Compass, Layers, Maximize, Minus, Plus } from 'lucide-react'
import GoogleMapView from './GoogleMapView'
import MockMap, { type MockMapProps } from './MockMap'
import { hasGoogleMapsKey } from '@/lib/routing/RoutingService'
import { cn } from '@/lib/utils'

/**
 * Harita bölmesi: API anahtarı varsa Google Maps WebGL, yoksa stilize mock.
 * Sağ alt custom kontrol grubu her iki modda da çalışır.
 */
export default function MapView(props: Omit<MockMapProps, 'showTraffic' | 'zoomSignal' | 'tilt'>) {
  const [showTraffic, setShowTraffic] = useState(false)
  const [tilt, setTilt] = useState(false)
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

  return (
    <div ref={rootRef} className="absolute inset-0 bg-ink-950">
      {hasGoogleMapsKey ? (
        <GoogleMapView {...props} showTraffic={showTraffic} tilt={tilt} zoomSignal={zoomSignal} />
      ) : (
        <MockMap {...props} showTraffic={showTraffic} tilt={tilt} zoomSignal={zoomSignal} />
      )}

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
          className={cn(ctrlBtn, tilt && 'text-cyan')}
          onClick={() => setTilt((t) => !t)}
          aria-label={tilt ? '2B görünüme geç' : '3B görünüme geç'}
          title="3D/2D"
        >
          <Box className="h-4 w-4" />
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
        <button
          type="button"
          className={ctrlBtn}
          onClick={() => {
            setTilt(false)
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
