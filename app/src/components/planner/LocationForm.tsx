import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpDown, Loader2, Route } from 'lucide-react'
import LocationField from './LocationField'
import type { Place } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { MapPickTarget } from './MockMap'

export interface LocationFormProps {
  origin: Place | null
  destination: Place | null
  loading: boolean
  onOriginChange: (p: Place | null) => void
  onDestinationChange: (p: Place | null) => void
  onSwap: () => void
  onSearch: () => void
  autocomplete: (query: string) => Promise<Place[]>
  pickTarget?: MapPickTarget | null
  onPickFromMap?: (target: MapPickTarget) => void
}

export default function LocationForm({
  origin,
  destination,
  loading,
  onOriginChange,
  onDestinationChange,
  onSwap,
  onSearch,
  autocomplete,
  pickTarget = null,
  onPickFromMap,
}: LocationFormProps) {
  const [invalid, setInvalid] = useState(false)
  const [swapDeg, setSwapDeg] = useState(0)
  const ready = Boolean(origin && destination)

  // aynı nokta seçilirse alan shake
  useEffect(() => {
    if (origin && destination && origin.id === destination.id) {
      setInvalid(true)
      const t = window.setTimeout(() => setInvalid(false), 700)
      return () => window.clearTimeout(t)
    }
  }, [origin, destination])

  const samePlace = Boolean(origin && destination && origin.id === destination.id)
  const canSearch = ready && !loading && !samePlace
  const submitRef = useRef<HTMLButtonElement>(null)

  const handleSwap = () => {
    setSwapDeg((d) => d + 180)
    onSwap()
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSearch) onSearch()
      }}
    >
      <div className="flex items-stretch gap-2">
        {/* bağlı input: nokta ikonları + kesikli çizgi */}
        <div className="flex w-6 shrink-0 flex-col items-center py-4" aria-hidden="true">
          <span className="mt-1 h-3 w-3 rounded-full border-2 border-cyan bg-transparent" />
          <span className="my-1 w-px flex-1 border-l-2 border-dashed border-ink-700" />
          <span className="mb-1 h-3 w-3 rounded-full bg-emerald shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <LocationField
            variant="origin"
            placeholder="Başlangıç noktası"
            value={origin}
            onChange={onOriginChange}
            autocomplete={autocomplete}
            showLocate
            picking={pickTarget === 'origin'}
            onPickFromMap={onPickFromMap ? () => onPickFromMap('origin') : undefined}
            invalid={invalid}
          />
          <LocationField
            variant="destination"
            placeholder="Nereye gidiyorsun?"
            value={destination}
            onChange={onDestinationChange}
            autocomplete={autocomplete}
            picking={pickTarget === 'destination'}
            onPickFromMap={onPickFromMap ? () => onPickFromMap('destination') : undefined}
            invalid={invalid}
          />
        </div>
        <div className="flex items-center">
          <motion.button
            type="button"
            onClick={handleSwap}
            animate={{ rotate: swapDeg }}
            transition={{ duration: 0.3 }}
            className="h-9 w-9 shrink-0 rounded-xl border border-ink-700 bg-ink-800 text-mist transition-colors hover:border-cyan/50 hover:text-cyan"
            aria-label="Başlangıç ve varışı takas et"
            title="Takas et"
          >
            <ArrowUpDown className="mx-auto h-4 w-4" />
          </motion.button>
        </div>
      </div>

      <button
        ref={submitRef}
        type="submit"
        disabled={!canSearch}
        title={!ready ? 'İki nokta da gerekli' : samePlace ? 'Başlangıç ve varış aynı olamaz' : undefined}
        className={cn(
          'flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-semibold transition',
          canSearch
            ? // bg-cta/bg-cta-hover cn()'teki tailwind-merge tarafından çakışma sanılıp
              // siliniyor (ikisi de bg-* grubu) — standart sınıflar kullan
              'bg-cyan text-ink-950 transition-colors hover:bg-cyan-deep active:scale-[0.98]'
            : 'cursor-not-allowed bg-ink-800 text-faint opacity-40',
        )}
      >
        {loading ? (
          <>
            <Loader2 className="h-[18px] w-[18px] animate-spin" />
            Rotalar hesaplanıyor…
          </>
        ) : (
          <>
            <Route className="h-[18px] w-[18px]" />
            Rotaları Bul
          </>
        )}
      </button>
    </form>
  )
}
