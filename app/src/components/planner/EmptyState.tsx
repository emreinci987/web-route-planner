import { motion } from 'framer-motion'
import type { Place } from '@/lib/types'
import { KNOWN_PLACES } from '@/lib/routing/places'

const QUICK_PAIRS: [string, string][] = [
  ['Kadıköy', 'Beşiktaş'],
  ['Ataşehir', 'İstanbul Havalimanı'],
  ['Kızılay', 'Çankaya'],
]

function EmptyRouteArt() {
  return (
    <svg viewBox="0 0 280 96" fill="none" className="mx-auto h-20 w-64" aria-hidden="true">
      <circle cx="20" cy="70" r="6" stroke="#22D3EE" strokeWidth="2.5" />
      <circle cx="260" cy="26" r="6" fill="#34D399" fillOpacity="0.25" stroke="#34D399" strokeWidth="2.5" />
      <path
        d="M 30 66 C 90 70, 110 20, 170 30 C 205 36, 225 34, 250 28"
        stroke="#22D3EE"
        strokeOpacity="0.5"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="8 10"
        className="animate-route-flow"
      />
      <text x="128" y="24" fill="#5B6B85" fontSize="26" fontFamily="inherit" fontWeight="700">
        ?
      </text>
    </svg>
  )
}

export interface EmptyStateProps {
  onQuickPair: (origin: Place, destination: Place) => void
}

export default function EmptyState({ onQuickPair }: EmptyStateProps) {
  const pick = (fromName: string, toName: string) => {
    const from = KNOWN_PLACES.find((p) => p.name === fromName)
    const to = KNOWN_PLACES.find((p) => p.name === toName)
    if (from && to) onQuickPair(from, to)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="mt-8 flex flex-col items-center px-2 text-center"
    >
      <EmptyRouteArt />
      <h2 className="mt-4 font-display text-2xl font-semibold text-paper">Nereden nereye?</h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-mist">
        İki noktayı gir, alternatif rotaları ve en iyi çıkış zamanını gör.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {QUICK_PAIRS.map(([from, to]) => (
          <button
            key={`${from}-${to}`}
            type="button"
            onClick={() => pick(from, to)}
            className="rounded-full border border-ink-700 bg-ink-800 px-4 py-2 text-[13px] font-medium text-mist transition-colors hover:border-cyan/50 hover:text-cyan"
          >
            {from} → {to}
          </button>
        ))}
      </div>
    </motion.div>
  )
}
