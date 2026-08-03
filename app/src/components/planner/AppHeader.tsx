import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'framer-motion'
import { Bike, Bus, Car, Footprints, History, Settings } from 'lucide-react'
import { getRecentRoutes, type RecentRoute } from '@/lib/recentSearches'
import type { AvoidOptions, Place, TravelMode } from '@/lib/types'
import { cn } from '@/lib/utils'

const MODES: { key: TravelMode; label: string; icon: typeof Car }[] = [
  { key: 'drive', label: 'Araba', icon: Car },
  { key: 'walk', label: 'Yürüyüş', icon: Footprints },
  { key: 'bicycle', label: 'Bisiklet', icon: Bike },
  { key: 'transit', label: 'Toplu taşıma', icon: Bus },
]

const AVOID_ITEMS: { key: keyof AvoidOptions; label: string }[] = [
  { key: 'highways', label: 'Otoyollardan kaçın' },
  { key: 'tolls', label: 'Ücretli yollardan kaçın' },
  { key: 'ferries', label: 'Feribotlardan kaçın' },
]

export interface AppHeaderProps {
  origin: Place | null
  destination: Place | null
  travelMode: TravelMode
  avoid: AvoidOptions
  onModeChange: (mode: TravelMode) => void
  onAvoidChange: (avoid: Partial<AvoidOptions>) => void
  onPickRecent: (origin: Place, destination: Place) => void
}

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onOutside])
  return ref
}

export default function AppHeader({
  origin,
  destination,
  travelMode,
  avoid,
  onModeChange,
  onAvoidChange,
  onPickRecent,
}: AppHeaderProps) {
  const [historyOpen, setHistoryOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [recent, setRecent] = useState<RecentRoute[]>([])
  const historyRef = useClickOutside(() => setHistoryOpen(false))
  const settingsRef = useClickOutside(() => setSettingsOpen(false))

  const item = 'flex h-9 w-9 items-center justify-center rounded-xl border border-ink-700 bg-ink-800 text-mist transition-colors hover:border-cyan/40 hover:text-cyan'

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-ink-700 bg-ink-900 px-4">
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Link to="/" className="flex items-center gap-2" aria-label="YolZeka ana sayfa">
          <img src="/logo.svg" alt="" width={26} height={26} className="rounded-md" />
          <span className="font-display text-[17px] font-bold tracking-tight text-paper">
            Yol<span className="text-cyan">Zeka</span>
          </span>
        </Link>
      </motion.div>

      {/* aktif rota özeti (sadece desktop) */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="hidden min-w-0 flex-1 justify-center lg:flex"
        aria-live="polite"
      >
        {origin && destination && (
          <span className="truncate font-mono text-[13px] text-faint">
            {origin.name} <span className="text-cyan">→</span> {destination.name}
          </span>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="flex items-center gap-2"
      >
        {/* ulaşım modu segmented control */}
        <div className="flex rounded-xl border border-ink-700 bg-ink-800 p-1" role="tablist" aria-label="Ulaşım modu">
          {MODES.map(({ key, label, icon: Icon }) => {
            const active = key === travelMode
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                title={label}
                onClick={() => onModeChange(key)}
                className={cn(
                  'relative flex h-8 w-9 items-center justify-center rounded-lg transition-colors',
                  active ? 'text-ink-950' : 'text-faint hover:text-mist',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mode-pill"
                    className="absolute inset-0 rounded-lg bg-cyan"
                    transition={{ duration: 0.25 }}
                  />
                )}
                <Icon className="relative h-4 w-4" />
                <span className="sr-only">{label}</span>
              </button>
            )
          })}
        </div>

        {/* geçmiş */}
        <div ref={historyRef} className="relative">
          <button
            type="button"
            className={item}
            aria-label="Son aramalar"
            aria-expanded={historyOpen}
            onClick={() => {
              setRecent(getRecentRoutes())
              setHistoryOpen((v) => !v)
              setSettingsOpen(false)
            }}
          >
            <History className="h-4 w-4" />
          </button>
          {historyOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 py-1.5 shadow-2xl">
              <p className="px-3.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Son aramalar
              </p>
              {recent.length === 0 && (
                <p className="px-3.5 py-2.5 text-[13px] text-faint">Henüz arama yok</p>
              )}
              {recent.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    onPickRecent(r.origin, r.destination)
                    setHistoryOpen(false)
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] text-mist transition-colors hover:bg-ink-800 hover:text-paper"
                >
                  <History className="h-3.5 w-3.5 shrink-0 text-faint" />
                  <span className="truncate">
                    {r.origin.name} → {r.destination.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ayarlar */}
        <div ref={settingsRef} className="relative">
          <button
            type="button"
            className={item}
            aria-label="Rota ayarları"
            aria-expanded={settingsOpen}
            onClick={() => {
              setSettingsOpen((v) => !v)
              setHistoryOpen(false)
            }}
          >
            <Settings className="h-4 w-4" />
          </button>
          {settingsOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-ink-700 bg-ink-900 p-3.5 shadow-2xl">
              <p className="pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Kaçınma seçenekleri
              </p>
              {AVOID_ITEMS.map(({ key, label }) => (
                <label key={key} className="flex cursor-pointer items-center justify-between py-2">
                  <span className="text-[13px] text-mist">{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={avoid[key]}
                    aria-label={label}
                    onClick={() => onAvoidChange({ [key]: !avoid[key] })}
                    className={cn(
                      'relative h-6 w-11 rounded-full transition-colors',
                      avoid[key] ? 'bg-cyan' : 'bg-ink-700',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 h-5 w-5 rounded-full bg-paper transition-transform',
                        avoid[key] ? 'translate-x-[22px]' : 'translate-x-0.5',
                      )}
                    />
                  </button>
                </label>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </header>
  )
}
