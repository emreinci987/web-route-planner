import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import RouteCard from './RouteCard'
import type { RouteAlternative } from '@/lib/types'

type SortKey = 'recommended' | 'fastest' | 'shortest'

const SORT_LABELS: Record<SortKey, string> = {
  recommended: 'Önerilen',
  fastest: 'En hızlı',
  shortest: 'En kısa',
}

function sorted(routes: RouteAlternative[], key: SortKey): RouteAlternative[] {
  const copy = [...routes]
  if (key === 'fastest') copy.sort((a, b) => a.durationSec - b.durationSec)
  else if (key === 'shortest') copy.sort((a, b) => a.distanceM - b.distanceM)
  return copy
}

function timeAgo(ts: number | null): string {
  if (!ts) return ''
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (sec < 45) return 'az önce'
  const min = Math.round(sec / 60)
  return `${min} dk önce`
}

export interface RouteListProps {
  routes: RouteAlternative[]
  selectedRouteId: string | null
  updatedAt: number | null
  onSelect: (routeId: string) => void
  onHover: (routeId: string | null) => void
  hoveredRouteId: string | null
}

export default function RouteList({
  routes,
  selectedRouteId,
  updatedAt,
  onSelect,
  onHover,
  hoveredRouteId,
}: RouteListProps) {
  const [sortKey, setSortKey] = useState<SortKey>('recommended')
  const [sortOpen, setSortOpen] = useState(false)
  const cardRefs = useRef(new Map<string, HTMLButtonElement | null>())

  const display = useMemo(() => sorted(routes, sortKey), [routes, sortKey])

  const handleSelect = (routeId: string) => {
    onSelect(routeId)
    cardRefs.current.get(routeId)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <section aria-label="Rota alternatifleri" className="mt-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-paper">
          {routes.length} rota bulundu
          <span className="ml-2 font-mono text-[12px] font-normal text-faint">
            {timeAgo(updatedAt)}
          </span>
        </h2>
        <div className="relative">
          <button
            type="button"
            onClick={() => setSortOpen((v) => !v)}
            className="flex items-center gap-1 rounded-lg border border-ink-700 bg-ink-800 px-2.5 py-1.5 text-[12px] font-medium text-mist transition-colors hover:text-paper"
            aria-haspopup="listbox"
            aria-expanded={sortOpen}
          >
            {SORT_LABELS[sortKey]}
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          {sortOpen && (
            <ul
              role="listbox"
              className="absolute right-0 top-full z-30 mt-1 w-32 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 py-1 shadow-2xl"
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <li key={key} role="option" aria-selected={key === sortKey}>
                  <button
                    type="button"
                    onClick={() => {
                      setSortKey(key)
                      setSortOpen(false)
                    }}
                    className={`w-full px-3 py-2 text-left text-[12px] transition-colors hover:bg-ink-800 ${
                      key === sortKey ? 'text-cyan' : 'text-mist'
                    }`}
                  >
                    {SORT_LABELS[key]}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* mobilde yatay snap-scroll carousel, lg+ dikey liste */}
      <div className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
        {display.map((route, i) => (
          <motion.div
            key={route.id}
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.12, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="w-[85%] shrink-0 snap-center lg:w-auto"
          >
            <RouteCard
              ref={(el) => {
                cardRefs.current.set(route.id, el)
              }}
              route={route}
              index={routes.indexOf(route)}
              selected={route.id === selectedRouteId}
              dimmed={hoveredRouteId !== null && hoveredRouteId !== route.id}
              onSelect={() => handleSelect(route.id)}
              onHover={onHover}
            />
          </motion.div>
        ))}
      </div>
    </section>
  )
}
