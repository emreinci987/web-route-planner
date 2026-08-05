import { forwardRef } from 'react'
import { motion } from 'framer-motion'
import { Map as MapIcon } from 'lucide-react'
import { formatDistance, formatDuration } from '@/lib/format'
import type { RouteAlternative } from '@/lib/types'
import { cn } from '@/lib/utils'

export const ROUTE_COLORS = ['#22D3EE', '#A78BFA', '#7C8DB5'] as const

export function routeColor(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length]!
}

export interface RouteCardProps {
  route: RouteAlternative
  index: number
  selected: boolean
  dimmed: boolean
  onSelect: () => void
  onHover: (routeId: string | null) => void
}

const RouteCard = forwardRef<HTMLButtonElement, RouteCardProps>(function RouteCard(
  { route, index, selected, dimmed, onSelect, onHover },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type="button"
      id={`route-card-${route.id}`}
      onClick={onSelect}
      onMouseEnter={() => onHover(route.id)}
      onMouseLeave={() => onHover(null)}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      aria-pressed={selected}
      className={cn(
        'group relative w-full rounded-2xl border p-5 text-left transition-[border-color,opacity,background-color] duration-200',
        selected
          ? 'border-cyan bg-ink-800 shadow-glow'
          : 'border-ink-700 bg-ink-900 hover:border-ink-700/80 hover:bg-ink-800/60',
        dimmed && 'opacity-60',
      )}
    >
      {selected && (
        <span className="absolute inset-y-4 left-0 w-[3px] rounded-full bg-cyan" aria-hidden="true" />
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-display text-[15px] font-semibold text-paper">
          {route.summary}
        </span>
        <span className="flex items-center gap-2">
          <span className="hidden items-center gap-1 text-[11px] font-medium text-cyan opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <MapIcon className="h-3.5 w-3.5" />
            Haritada gör
          </span>
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: routeColor(index) }}
            aria-hidden="true"
          />
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="tabular font-mono text-[34px] font-semibold leading-none text-paper">
          {formatDuration(route.durationSec)}
        </span>
        <span className="tabular font-mono text-sm text-mist">{formatDistance(route.distanceM)}</span>
        {route.hasTolls && (
          <span className="rounded-full border border-ink-700 bg-ink-800 px-2 py-0.5 text-[11px] text-faint">
            ücretli
          </span>
        )}
      </div>
    </motion.button>
  )
})

export default RouteCard
