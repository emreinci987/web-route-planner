import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Building2, Clock, Crosshair, MapPin, MapPinned, Navigation, Plane, X } from 'lucide-react'
import { getRecentPlaces, pushRecentPlace } from '@/lib/recentSearches'
import type { Place, PlaceKind } from '@/lib/types'
import { cn } from '@/lib/utils'

function kindIcon(kind: PlaceKind) {
  switch (kind) {
    case 'business':
      return Building2
    case 'neighborhood':
      return Navigation
    case 'airport':
      return Plane
    default:
      return MapPin
  }
}

export interface LocationFieldProps {
  variant: 'origin' | 'destination'
  placeholder: string
  value: Place | null
  onChange: (place: Place | null) => void
  autocomplete: (query: string) => Promise<Place[]>
  /** sadece başlangıç alanında "Konumumu kullan" */
  showLocate?: boolean
  /** haritadan seçim aktifken vurgula */
  picking?: boolean
  onPickFromMap?: () => void
  /** aynı nokta hatası — shake + kırmızı ring */
  invalid?: boolean
}

export default function LocationField({
  variant,
  placeholder,
  value,
  onChange,
  autocomplete,
  showLocate = false,
  picking = false,
  onPickFromMap,
  invalid = false,
}: LocationFieldProps) {
  const listId = useId()
  const [text, setText] = useState(value?.name ?? '')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<Place[]>([])
  const [recent, setRecent] = useState<Place[]>([])
  const [noResult, setNoResult] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [locating, setLocating] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<number>(0)
  const seqRef = useRef(0)

  // dışarıdan value değişirse (takas, chip, konum) input'u senkronla
  const [prevValue, setPrevValue] = useState(value)
  if (prevValue !== value) {
    setPrevValue(value)
    setText(value?.name ?? '')
  }

  // dış tıklamada dropdown kapat
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const runSearch = useCallback(
    (query: string) => {
      window.clearTimeout(debounceRef.current)
      const q = query.trim()
      if (q.length < 2) {
        setResults([])
        setNoResult(false)
        return
      }
      debounceRef.current = window.setTimeout(async () => {
        const seq = ++seqRef.current
        try {
          const found = await autocomplete(q)
          if (seq !== seqRef.current) return
          setResults(found)
          setNoResult(found.length === 0)
        } catch {
          if (seq !== seqRef.current) return
          setResults([])
          setNoResult(true)
        }
      }, 220)
    },
    [autocomplete],
  )

  const openDropdown = () => {
    setRecent(getRecentPlaces())
    setOpen(true)
    if (text.trim().length >= 2) runSearch(text)
  }

  const select = (place: Place) => {
    pushRecentPlace(place)
    onChange(place)
    setText(place.name)
    setOpen(false)
    setActiveIndex(-1)
  }

  const clear = () => {
    onChange(null)
    setText('')
    setResults([])
    setNoResult(false)
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const place: Place = {
          id: 'current-location',
          name: 'Konumum',
          address: `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`,
          latLng: { lat: pos.coords.latitude, lng: pos.coords.longitude },
          kind: 'current-location',
        }
        select(place)
      },
      () => setLocating(false),
      { timeout: 8000 },
    )
  }

  const visible = text.trim().length >= 2 ? results : recent
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(visible.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(-1, i - 1))
    } else if (e.key === 'Enter') {
      const pick = activeIndex >= 0 ? visible[activeIndex] : visible[0]
      if (pick) {
        e.preventDefault()
        select(pick)
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showingRecent = text.trim().length < 2 && recent.length > 0

  return (
    <div ref={rootRef} className="relative flex-1">
      <motion.div
        animate={invalid ? { x: [0, -6, 6, -3, 0] } : { x: 0 }}
        transition={{ duration: 0.4 }}
        className={cn(
          'flex items-center gap-1.5 rounded-xl border bg-ink-800 pr-2 transition-shadow',
          invalid
            ? 'border-red ring-2 ring-red/50'
            : 'border-ink-700 focus-within:border-cyan focus-within:ring-2 focus-within:ring-cyan/60',
        )}
      >
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent px-4 py-3.5 text-[15px] text-paper outline-none placeholder:text-faint"
          placeholder={placeholder}
          value={text}
          onFocus={openDropdown}
          onChange={(e) => {
            setText(e.target.value)
            if (value) onChange(null)
            setOpen(true)
            setActiveIndex(-1)
            runSearch(e.target.value)
          }}
          onKeyDown={onKeyDown}
        />
        {showLocate && (
          <button
            type="button"
            onClick={useMyLocation}
            className="rounded-lg p-1.5 text-faint transition-colors hover:bg-ink-700 hover:text-cyan"
            aria-label="Konumumu kullan"
            title="Konumumu kullan"
          >
            <Crosshair className={cn('h-4 w-4', locating && 'animate-spin text-cyan')} />
          </button>
        )}
        {onPickFromMap && (
          <button
            type="button"
            onClick={onPickFromMap}
            aria-pressed={picking}
            className={cn(
              'rounded-lg p-1.5 transition-colors hover:bg-ink-700',
              picking ? 'bg-ink-700 text-cyan' : 'text-faint hover:text-cyan',
            )}
            aria-label={variant === 'origin' ? 'Haritadan başlangıç seç' : 'Haritadan varış seç'}
            title={variant === 'origin' ? 'Haritadan başlangıç seç' : 'Haritadan varış seç'}
          >
            <MapPinned className="h-4 w-4" />
          </button>
        )}
        {text.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="rounded-lg p-1.5 text-faint transition-colors hover:bg-ink-700 hover:text-paper"
            aria-label="Temizle"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </motion.div>

      <AnimatePresence>
        {open && (visible.length > 0 || noResult) && (
          <motion.ul
            id={listId}
            role="listbox"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl"
          >
            {showingRecent && (
              <li className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Son aramalar
              </li>
            )}
            {visible.map((place, i) => {
              const Icon = showingRecent ? Clock : kindIcon(place.kind)
              return (
                <motion.li
                  key={place.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.16 }}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => select(place)}
                    onMouseEnter={() => setActiveIndex(i)}
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors',
                      i === activeIndex ? 'bg-ink-700' : 'hover:bg-ink-800',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-faint" />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] text-paper">{place.name}</span>
                      <span className="block truncate text-[13px] text-faint">{place.address}</span>
                    </span>
                  </button>
                </motion.li>
              )
            })}
            {noResult && (
              <li className="px-4 py-3.5 text-sm text-faint">
                Sonuç bulunamadı — yazımı kontrol et
              </li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
