import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { parseLatLng } from '@/lib/parseLatLng'
import type { LatLng, Place } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface MapSearchBoxProps {
  onGoTo: (latLng: LatLng) => void
  autocomplete: (query: string) => Promise<Place[]>
  resolvePlace?: (place: Place) => Promise<Place>
}

/**
 * Harita üstü arama — koordinat ("41.02, 29.00") veya yer adı.
 * Enter / öneri seçimi haritayı o noktaya götürür.
 */
export default function MapSearchBox({ onGoTo, autocomplete, resolvePlace }: MapSearchBoxProps) {
  const listId = useId()
  const rootRef = useRef<HTMLFormElement>(null)
  const seqRef = useRef(0)
  const debounceRef = useRef(0)
  const [text, setText] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const runSuggest = useCallback(
    (query: string) => {
      window.clearTimeout(debounceRef.current)
      const q = query.trim()
      if (q.length < 2 || parseLatLng(q)) {
        setResults([])
        return
      }
      debounceRef.current = window.setTimeout(async () => {
        const seq = ++seqRef.current
        try {
          const found = await autocomplete(q)
          if (seq !== seqRef.current) return
          setResults(found)
          setOpen(found.length > 0)
        } catch {
          if (seq !== seqRef.current) return
          setResults([])
        }
      }, 220)
    },
    [autocomplete],
  )

  const goToPlace = async (place: Place) => {
    setBusy(true)
    setError(null)
    try {
      const resolved = place.latLng ? place : (await resolvePlace?.(place)) ?? place
      if (!resolved.latLng) {
        setError('Konum çözümlenemedi')
        return
      }
      onGoTo(resolved.latLng)
      setText(place.name)
      setOpen(false)
      setResults([])
    } finally {
      setBusy(false)
    }
  }

  const submitQuery = async (query: string) => {
    const q = query.trim()
    if (!q) return
    setError(null)
    const coords = parseLatLng(q)
    if (coords) {
      onGoTo(coords)
      setOpen(false)
      setResults([])
      return
    }
    const pick = activeIndex >= 0 ? results[activeIndex] : results[0]
    if (pick) {
      await goToPlace(pick)
      return
    }
    setBusy(true)
    try {
      const found = await autocomplete(q)
      const first = found[0]
      if (!first) {
        setError('Konum bulunamadı')
        return
      }
      await goToPlace(first)
    } catch {
      setError('Konum bulunamadı')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      ref={rootRef}
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault()
        void submitQuery(text)
      }}
    >
      <div
        className={cn(
          'flex items-center gap-1 rounded-xl border bg-ink-900/95 pr-1 shadow-xl backdrop-blur',
          error ? 'border-red/60' : 'border-ink-700 focus-within:border-cyan focus-within:ring-2 focus-within:ring-cyan/50',
        )}
      >
        <label className="sr-only" htmlFor="map-goto-search">
          Haritada konuma git
        </label>
        <input
          id="map-goto-search"
          type="search"
          autoComplete="off"
          placeholder="Koordinat veya yer — 41.02, 29.00"
          aria-label="Haritada konuma git"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[13px] text-paper outline-none placeholder:text-faint"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setError(null)
            setActiveIndex(-1)
            setOpen(true)
            runSuggest(e.target.value)
          }}
          onFocus={() => {
            if (results.length > 0) setOpen(true)
          }}
          onKeyDown={(e) => {
            if (!open || results.length === 0) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActiveIndex((i) => Math.min(results.length - 1, i + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActiveIndex((i) => Math.max(-1, i - 1))
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
        />
        <button
          type="submit"
          className="rounded-lg p-1.5 text-faint transition-colors hover:bg-ink-700 hover:text-cyan"
          aria-label="Konuma git"
          title="Konuma git"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin text-cyan" /> : <Search className="h-4 w-4" />}
        </button>
      </div>
      {error && (
        <p className="mt-1 px-1 text-[11px] text-red" role="alert">
          {error}
        </p>
      )}
      {open && results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl"
        >
          {results.map((place, i) => (
            <li key={place.id} role="option" aria-selected={i === activeIndex}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void goToPlace(place)}
                onMouseEnter={() => setActiveIndex(i)}
                className={cn(
                  'flex w-full flex-col px-3 py-2 text-left text-[13px] transition-colors',
                  i === activeIndex ? 'bg-ink-700' : 'hover:bg-ink-800',
                )}
              >
                <span className="truncate text-paper">{place.name}</span>
                <span className="truncate text-[11px] text-faint">{place.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
