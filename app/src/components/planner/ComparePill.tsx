import { MoveRight } from 'lucide-react'
import { departureSentence, formatDuration } from '@/lib/format'
import type { DepartureForecast } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface ComparePillProps {
  now: DepartureForecast
  /** slider ile seçilen (veya önerilen) kalkış */
  selected: DepartureForecast
}

/** "Şimdi 35 dk → 30 dk sonra 28 dk · 7 dk kazan" karşılaştırma hapı */
export default function ComparePill({ now, selected }: ComparePillProps) {
  const savingSec = Math.max(0, now.predictedDurationSec - selected.predictedDurationSec)
  const savingMin = Math.round(savingSec / 60)
  return (
    <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-[1fr_auto_1fr] min-[400px]:items-stretch">
      <div className="rounded-xl border border-ink-700 bg-ink-900 p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          Şimdi çıkarsan
        </div>
        <div className="tabular mt-1 font-mono text-[28px] font-semibold leading-none text-paper">
          {formatDuration(now.predictedDurationSec)}
        </div>
        <div className="mt-1 text-[12px] text-faint">{departureSentence(now.time)}</div>
      </div>

      <div className="flex items-center justify-center text-faint" aria-hidden="true">
        <MoveRight className="h-5 w-5 rotate-90 min-[400px]:rotate-0" />
      </div>

      <div
        className={cn(
          'relative rounded-xl border p-3.5',
          savingMin > 0 ? 'border-cyan bg-cyan/5' : 'border-ink-700 bg-ink-900',
        )}
      >
        {savingMin > 0 && (
          <span className="absolute -top-2.5 right-3 rounded-full bg-emerald px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-950">
            −{savingMin} dk
          </span>
        )}
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          En iyi zaman
        </div>
        <div
          className={cn(
            'tabular mt-1 font-mono text-[28px] font-semibold leading-none',
            savingMin > 0 ? 'text-cyan' : 'text-paper',
          )}
        >
          {formatDuration(selected.predictedDurationSec)}
        </div>
        <div className="mt-1 text-[12px] text-faint">{departureSentence(selected.time)}</div>
      </div>
    </div>
  )
}
