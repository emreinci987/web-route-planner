import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Link2,
  List,
  Merge,
  Printer,
  RotateCw,
  Ship,
} from 'lucide-react'
import { formatDistance, formatDuration } from '@/lib/format'
import type { Maneuver, RouteAlternative, TrafficLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

const MANEUVER_ICONS: Record<Maneuver, typeof ArrowUp> = {
  depart: Flag,
  straight: ArrowUp,
  'turn-left': CornerUpLeft,
  'turn-right': CornerUpRight,
  'slight-left': ArrowUpLeft,
  'slight-right': ArrowUpRight,
  merge: Merge,
  roundabout: RotateCw,
  ferry: Ship,
  arrive: Flag,
}

const TRAFFIC_BAR: Record<TrafficLevel, string> = {
  free: 'bg-emerald',
  moderate: 'bg-amber',
  heavy: 'bg-red',
}

export interface StepsPanelProps {
  route: RouteAlternative
  destinationName: string
  onFocusStep: (latLng: { lat: number; lng: number }) => void
}

export default function StepsPanel({ route, destinationName, onFocusStep }: StepsPanelProps) {
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard kapalı olabilir */
    }
  }

  if (!open) {
    return (
      <section aria-label="Yol tarifi" className="mt-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-700 bg-ink-800 py-3 text-[14px] font-medium text-mist transition-colors hover:border-cyan/50 hover:text-cyan"
        >
          <List className="h-4 w-4" />
          Yol tarifi al
          <span className="font-mono text-[12px] text-faint">({route.steps.length} adım)</span>
        </button>
      </section>
    )
  }

  return (
    <section aria-label="Yol tarifi" className="mt-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-paper">
          Yol tarifi
          <span className="tabular ml-2 font-mono text-[12px] font-normal text-faint">
            {formatDistance(route.distanceM)} · {formatDuration(route.durationSec)}
          </span>
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={share}
            className="rounded-lg p-2 text-faint transition-colors hover:bg-ink-800 hover:text-cyan"
            aria-label="Rotayı paylaş"
            title={copied ? 'Kopyalandı!' : 'Rotayı paylaş'}
          >
            <Link2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg p-2 text-faint transition-colors hover:bg-ink-800 hover:text-cyan"
            aria-label="Yazdır"
            title="Yazdır"
          >
            <Printer className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ol className="mt-3 max-h-80 space-y-1 overflow-y-auto pr-1">
        {route.steps.map((step, i) => {
          const Icon = MANEUVER_ICONS[step.maneuver] ?? ArrowUp
          return (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i, 12) * 0.04, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveIdx(i)
                  onFocusStep(step.latLng)
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors duration-150',
                  activeIdx === i ? 'bg-ink-700' : 'hover:bg-ink-800',
                )}
              >
                <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-800">
                  <span
                    className={cn('absolute inset-y-1 left-0 w-0.5 rounded-full', TRAFFIC_BAR[step.traffic])}
                    aria-hidden="true"
                  />
                  <Icon className="h-4 w-4 text-mist" />
                </span>
                <span className="min-w-0 flex-1 text-[14px] leading-snug text-paper">
                  {step.instruction}
                </span>
                {step.distanceM > 0 && (
                  <span className="tabular shrink-0 font-mono text-[12px] text-faint">
                    {formatDistance(step.distanceM)}
                  </span>
                )}
              </button>
            </motion.li>
          )
        })}
        <li className="flex items-center gap-3 px-2 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald/15">
            <Flag className="h-4 w-4 text-emerald" />
          </span>
          <span className="text-[14px] font-medium text-emerald">Varış: {destinationName}</span>
        </li>
      </ol>
    </section>
  )
}
