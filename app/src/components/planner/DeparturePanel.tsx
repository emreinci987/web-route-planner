import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, HelpCircle, Sparkles, Undo2 } from 'lucide-react'
import ComparePill from './ComparePill'
import DepartureChart from './DepartureChart'
import TimeWindowChart from './TimeWindowChart'
import { formatClock, formatDuration } from '@/lib/format'
import {
  dateToTimeInput,
  estimateConfidence,
  findBestDeparture,
  findBestDepartureAround,
  isStableForecast,
  timeInputToDate,
} from '@/lib/predict/trafficModel'
import type { DepartureForecast } from '@/lib/types'

export interface DeparturePanelProps {
  forecasts: DepartureForecast[]
  stepMin: number
  horizonMin: number
  /** Kullanıcının planladığı çıkış saati (null → şimdi modu) */
  plannedDeparture: Date | null
  onPlannedDepartureChange: (date: Date | null) => void
}

/**
 * Çıkış Zamanı Optimizasyonu paneli — saat inputu + öneri rozeti +
 * (şimdi modunda ComparePill + slider grafik / planlı modda ±1,5 sa pencere grafiği).
 */
export default function DeparturePanel({
  forecasts,
  stepMin,
  horizonMin,
  plannedDeparture,
  onPlannedDepartureChange,
}: DeparturePanelProps) {
  const [offsetMin, setOffsetMin] = useState(0)
  const [showConfTip, setShowConfTip] = useState(false)
  const [prevForecasts, setPrevForecasts] = useState(forecasts)
  const [timeInput, setTimeInput] = useState(() => dateToTimeInput(new Date()))

  const rec = useMemo(() => {
    if (forecasts.length === 0 || plannedDeparture) return null
    try {
      return findBestDeparture(forecasts)
    } catch {
      return null
    }
  }, [forecasts, plannedDeparture])

  // planlı mod: ±90 dk pencerede anchor-bazlı en iyi kalkış
  const recAround = useMemo(() => {
    if (!plannedDeparture || forecasts.length === 0) return null
    try {
      return findBestDepartureAround(forecasts, plannedDeparture, new Date())
    } catch {
      return null
    }
  }, [forecasts, plannedDeparture])

  const stable = useMemo(() => isStableForecast(forecasts), [forecasts])
  const confidence = useMemo(() => estimateConfidence(forecasts), [forecasts])

  const isTomorrow = plannedDeparture
    ? plannedDeparture.getDate() !== new Date().getDate()
    : false

  const handleTimeChange = (value: string) => {
    setTimeInput(value)
    const date = timeInputToDate(value)
    if (date) onPlannedDepartureChange(date)
  }

  const resetToNow = () => {
    setTimeInput(dateToTimeInput(new Date()))
    onPlannedDepartureChange(null)
  }

  // slider → pill senkronu: offset'e en yakın tahmin (şimdi modu)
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

  if (forecasts.length === 0 || (!rec && !recAround)) return null
  if (rec && !selected) return null

  const savingMin = rec ? Math.round(rec.savingSec / 60) : 0
  const showWaitBanner = rec ? !stable && savingMin > 0 : false
  const aroundSavingMin = recAround ? Math.round(recAround.savingSec / 60) : 0

  const announce = recAround
    ? aroundSavingMin > 0
      ? `Planına göre en hızlı çıkış ${formatClock(recAround.best.time)}, ${aroundSavingMin} dakika kazanç`
      : 'Planladığın saat en hızlı pencerede'
    : showWaitBanner
      ? `${Math.round((new Date(rec!.best.time).getTime() - new Date(rec!.now.time).getTime()) / 60000)} dakika bekleyerek ${savingMin} dakika kazan`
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

      {/* planlanan çıkış saati inputu */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label
          htmlFor="planned-departure-time"
          className="flex items-center gap-1.5 text-[13px] font-medium text-mist"
        >
          <Clock className="h-4 w-4 text-violet" />
          Planladığın çıkış saati:
        </label>
        <input
          id="planned-departure-time"
          type="time"
          value={timeInput}
          onChange={(e) => handleTimeChange(e.target.value)}
          className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 font-mono text-[13px] text-paper outline-none transition-colors focus:border-violet [color-scheme:dark]"
        />
        {isTomorrow && (
          <span className="rounded-full border border-violet/40 bg-violet/10 px-2 py-0.5 text-[11px] font-medium text-violet">
            yarın
          </span>
        )}
        {plannedDeparture && (
          <button
            type="button"
            onClick={resetToNow}
            className="flex items-center gap-1 rounded-full border border-ink-700 bg-ink-900 px-2.5 py-1 text-[11px] font-medium text-faint transition-colors hover:border-cyan/40 hover:text-cyan"
          >
            <Undo2 className="h-3 w-3" />
            Şimdi moduna dön
          </button>
        )}
      </div>

      {/* şimdi modu — öneri rozeti + ComparePill + slider grafik */}
      {rec && !recAround && (
        <>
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

          <div className="mt-4">
            <ComparePill now={rec.now} selected={selected!} />
          </div>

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
        </>
      )}

      {/* planlı mod — anchor rozeti + ±1,5 sa / 15 dk pencere grafiği */}
      {recAround && plannedDeparture && (
        <>
          {aroundSavingMin > 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-emerald/40 bg-emerald/10 p-3.5 shadow-[0_0_24px_-6px_rgba(52,211,153,0.35)]">
              <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald opacity-60 animate-pulse-ring" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald" />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-emerald">
                  <Clock className="mr-1.5 inline h-4 w-4 -mt-0.5" />
                  Planından {aroundSavingMin} dk hızlı: {formatClock(recAround.best.time)} çıkışı
                </p>
                <p className="mt-0.5 text-[13px] text-mist">
                  {formatClock(recAround.best.time)}'da çıkarsan yolculuk{' '}
                  {formatDuration(recAround.best.predictedDurationSec)} sürer — planladığın{' '}
                  {formatClock(recAround.anchorPoint.time)} çıkışında{' '}
                  {formatDuration(recAround.anchorPoint.predictedDurationSec)}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-emerald/40 bg-emerald/10 p-3.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
              <div>
                <p className="text-[15px] font-semibold text-emerald">
                  Planladığın saat en hızlı noktada
                </p>
                <p className="mt-0.5 text-[13px] text-mist">
                  {formatClock(recAround.anchorPoint.time)} çıkışı ±1,5 saatlik pencerenin en
                  düşük süresi — {formatDuration(recAround.anchorPoint.predictedDurationSec)}
                </p>
              </div>
            </div>
          )}

          <div className="mt-5">
            <TimeWindowChart
              forecasts={forecasts}
              anchor={plannedDeparture}
              best={recAround.best}
            />
          </div>
        </>
      )}

      {/* model güven satırı */}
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
