import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, HelpCircle, Sparkles } from 'lucide-react'
import ComparePill from './ComparePill'
import DepartureChart from './DepartureChart'
import { formatClock, formatDuration } from '@/lib/format'
import {
  estimateConfidence,
  findBestDeparture,
  isStableForecast,
} from '@/lib/predict/trafficModel'
import type { DepartureForecast } from '@/lib/types'

export interface DeparturePanelProps {
  forecasts: DepartureForecast[]
  stepMin: number
  horizonMin: number
}

/**
 * Çıkış Zamanı Optimizasyonu paneli — öneri rozeti + ComparePill + chart + güven satırı.
 */
export default function DeparturePanel({ forecasts, stepMin, horizonMin }: DeparturePanelProps) {
  const [offsetMin, setOffsetMin] = useState(0)
  const [showConfTip, setShowConfTip] = useState(false)
  const [prevForecasts, setPrevForecasts] = useState(forecasts)

  const rec = useMemo(() => {
    if (forecasts.length === 0) return null
    try {
      return findBestDeparture(forecasts)
    } catch {
      return null
    }
  }, [forecasts])

  const stable = useMemo(() => isStableForecast(forecasts), [forecasts])
  const confidence = useMemo(() => estimateConfidence(forecasts), [forecasts])

  // slider → pill senkronu: offset'e en yakın tahmin
  const selected = useMemo(() => {
    if (!rec) return null
    const nowMs = new Date(rec.now.time).getTime()
    const target = nowMs + offsetMin * 60000
    let nearest = rec.now
    let dBest = Infinity
    for (const f of forecasts) {
      const d = Math.abs(new Date(f.time).getTime() - target)
      if (d < dBest) {
        dBest = d
        nearest = f
      }
    }
    return nearest
  }, [offsetMin, forecasts, rec])

  // yeni tahmin geldiğinde slider önerilen kalkışa konumlanır (render sırasında state düzeltme)
  if (rec && prevForecasts !== forecasts) {
    const bestOffsetMin = Math.round(
      (new Date(rec.best.time).getTime() - new Date(rec.now.time).getTime()) / 60000,
    )
    const showWait = !stable && rec.savingSec >= 60
    setPrevForecasts(forecasts)
    setOffsetMin(showWait ? bestOffsetMin : 0)
  }

  if (!rec || forecasts.length === 0 || !selected) return null

  const savingMin = Math.round(rec.savingSec / 60)
  const showWaitBanner = !stable && savingMin > 0

  const announce = showWaitBanner
    ? `${Math.round((new Date(rec.best.time).getTime() - new Date(rec.now.time).getTime()) / 60000)} dakika bekleyerek ${savingMin} dakika kazan`
    : stable
      ? 'Şu an tahmine gerek yok, trafik stabil'
      : 'Şimdi çıkmak en iyisi'

  return (
    <motion.section
      aria-label="Çıkış zamanı optimizasyonu"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="mt-4 rounded-2xl border border-ink-700 bg-ink-800 p-5"
    >
      <div aria-live="polite" className="sr-only">
        {announce}
      </div>

      {/* 7.1 Öneri rozeti */}
      {showWaitBanner ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald/40 bg-emerald/10 p-3.5 shadow-[0_0_24px_-6px_rgba(52,211,153,0.35)]">
          <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald opacity-60 animate-pulse-ring" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald" />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-emerald">
              <Clock className="mr-1.5 inline h-4 w-4 -mt-0.5" />
              {Math.round((new Date(rec.best.time).getTime() - new Date(rec.now.time).getTime()) / 60000)}{' '}
              dk bekleyerek {savingMin} dk kazan
            </p>
            <p className="mt-0.5 text-[13px] text-mist">
              {formatClock(rec.best.time)}'da çıkarsan {formatDuration(rec.best.predictedDurationSec)}{' '}
              sürer
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-cyan/40 bg-cyan/10 p-3.5">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-cyan" />
          <div>
            <p className="text-[15px] font-semibold text-cyan">
              {stable ? 'Şu an tahmine gerek yok — trafik stabil' : 'Şimdi çıkmak en iyisi'}
            </p>
            {!stable && (
              <p className="mt-0.5 text-[13px] text-mist">
                Trafik önümüzdeki 2 saat daha kötüleşiyor.
              </p>
            )}
          </div>
        </div>
      )}

      {/* 7.2 Karşılaştırma */}
      <div className="mt-4">
        <ComparePill now={rec.now} selected={selected} />
      </div>

      {/* 7.3 Tahmin grafiği + slider */}
      <div className="mt-5">
        <DepartureChart
          forecasts={forecasts}
          best={rec.best}
          offsetMin={offsetMin}
          onOffsetChange={setOffsetMin}
          stepMin={stepMin}
          horizonMin={horizonMin}
        />
      </div>

      {/* 7.4 Model güven satırı */}
      <div className="mt-4 flex items-center gap-2 border-t border-ink-700/60 pt-3 text-[12px] text-faint">
        <span>
          Tahmin güveni: <span className="font-mono font-semibold text-violet">%{confidence}</span>
        </span>
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-700">
          <span className="block h-full rounded-full bg-violet" style={{ width: `${confidence}%` }} />
        </span>
        <span className="relative">
          <button
            type="button"
            aria-label="Model güveni hakkında"
            onMouseEnter={() => setShowConfTip(true)}
            onMouseLeave={() => setShowConfTip(false)}
            onFocus={() => setShowConfTip(true)}
            onBlur={() => setShowConfTip(false)}
            className="rounded-full p-0.5 text-faint transition-colors hover:text-mist"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
          {showConfTip && (
            <span className="absolute bottom-full left-1/2 z-20 mb-2 w-56 -translate-x-1/2 rounded-lg border border-ink-700 bg-ink-950 p-2.5 text-[11px] leading-relaxed text-mist shadow-xl">
              Geçmiş trafik örüntüleri ve canlı Google Routes verisiyle hesaplanan zaman serisi
              modeli. ±3 dk hata payı.
            </span>
          )}
        </span>
      </div>
    </motion.section>
  )
}
