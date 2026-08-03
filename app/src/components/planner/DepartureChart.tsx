import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { formatClock, formatDuration, formatOffset } from '@/lib/format'
import { trafficProfile, trafficTrendAt } from '@/lib/predict/trafficModel'
import type { DepartureForecast } from '@/lib/types'

const PAST_MIN = 30 // geçmiş referans penceresi (dk)

export interface ChartGeometry {
  width: number
  height: number
  padL: number
  padR: number
  padT: number
  padB: number
  innerW: number
  innerH: number
  xMin: number // -PAST_MIN
  xMax: number // horizon
  yMax: number // sn
  x: (min: number) => number
  y: (sec: number) => number
}

/** Saf geometri — unit test hedefi */
export function buildChartGeometry(
  width: number,
  height: number,
  forecasts: DepartureForecast[],
  horizonMin: number,
): ChartGeometry {
  const padL = 8
  const padR = 12
  const padT = 26
  const padB = 26
  const innerW = Math.max(10, width - padL - padR)
  const innerH = Math.max(10, height - padT - padB)
  const maxSec = Math.max(...forecasts.map((f) => f.predictedDurationSec), 60)
  const yMax = Math.ceil((maxSec * 1.18) / 60) * 60
  return {
    width,
    height,
    padL,
    padR,
    padT,
    padB,
    innerW,
    innerH,
    xMin: -PAST_MIN,
    xMax: horizonMin,
    yMax,
    x: (min) => padL + ((min - -PAST_MIN) / (horizonMin + PAST_MIN)) * innerW,
    y: (sec) => padT + innerH * (1 - sec / yMax),
  }
}

function toPath(points: { x: number; y: number }[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
}

function useMeasure<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(560)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) setWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

export interface DepartureChartProps {
  forecasts: DepartureForecast[]
  best: DepartureForecast
  offsetMin: number
  onOffsetChange: (min: number) => void
  stepMin: number
  horizonMin: number
}

export default function DepartureChart({
  forecasts,
  best,
  offsetMin,
  onOffsetChange,
  stepMin,
  horizonMin,
}: DepartureChartProps) {
  const reduced = useReducedMotion()
  const [wrapRef, width] = useMeasure<HTMLDivElement>()
  const [hoverMin, setHoverMin] = useState<number | null>(null)

  const height = width < 400 ? 160 : 192
  const geo = useMemo(
    () => buildChartGeometry(width, height, forecasts, horizonMin),
    [width, height, forecasts, horizonMin],
  )

  const now = forecasts[0]
  const bestMin = useMemo(() => {
    if (!now) return 0
    return Math.round((new Date(best.time).getTime() - new Date(now.time).getTime()) / 60000)
  }, [best, now])

  // geçmiş 30 dk referansı: mevcut süre profil oranıyla geriye yansıtılır
  const pastPath = useMemo(() => {
    if (!now) return ''
    const nowDate = new Date(now.time)
    const nowProfile = Math.max(trafficProfile(nowDate), 0.05)
    const pts: { x: number; y: number }[] = []
    for (let m = -PAST_MIN; m <= 0; m += stepMin) {
      const t = new Date(nowDate.getTime() + m * 60000)
      const sec = now.predictedDurationSec * (trafficProfile(t) / nowProfile)
      pts.push({ x: geo.x(m), y: geo.y(Math.min(sec, geo.yMax)) })
    }
    return toPath(pts)
  }, [now, geo, stepMin])

  const forecastPath = useMemo(() => {
    if (!now) return ''
    const nowMs = new Date(now.time).getTime()
    const pts = forecasts.map((f) => {
      const m = (new Date(f.time).getTime() - nowMs) / 60000
      return { x: geo.x(m), y: geo.y(f.predictedDurationSec) }
    })
    return toPath(pts)
  }, [forecasts, now, geo])

  const areaPath = useMemo(() => {
    if (!forecastPath || !now) return ''
    const nowMs = new Date(now.time).getTime()
    const last = forecasts[forecasts.length - 1]!
    const lastM = (new Date(last.time).getTime() - nowMs) / 60000
    const base = geo.y(0)
    return `${forecastPath} L ${geo.x(lastM).toFixed(1)} ${base} L ${geo.x(0).toFixed(1)} ${base} Z`
  }, [forecastPath, forecasts, now, geo])

  // hover → en yakın tahmin noktası
  const hoverForecast = useMemo(() => {
    if (hoverMin === null || !now) return null
    const nowMs = new Date(now.time).getTime()
    let nearest: DepartureForecast | null = null
    let nearestDist = Infinity
    for (const f of forecasts) {
      const m = (new Date(f.time).getTime() - nowMs) / 60000
      const d = Math.abs(m - hoverMin)
      if (d < nearestDist) {
        nearestDist = d
        nearest = f
      }
    }
    return nearest ? { forecast: nearest, min: (new Date(nearest.time).getTime() - nowMs) / 60000 } : null
  }, [hoverMin, forecasts, now])

  const offsetForecast = useMemo(() => {
    if (!now) return null
    const nowMs = new Date(now.time).getTime()
    const target = nowMs + offsetMin * 60000
    let nearest = forecasts[0]!
    let dBest = Infinity
    for (const f of forecasts) {
      const d = Math.abs(new Date(f.time).getTime() - target)
      if (d < dBest) {
        dBest = d
        nearest = f
      }
    }
    return nearest
  }, [forecasts, now, offsetMin])

  if (!now || forecasts.length < 2) return null

  const yTicks = [0.25, 0.5, 0.75].map((r) => geo.yMax * r)
  const xLabels: { min: number; label: string }[] = [
    { min: 0, label: 'Şimdi' },
    { min: 30, label: '+30 dk' },
    { min: 60, label: '+1 sa' },
    { min: 90, label: '+1,5 sa' },
    { min: 120, label: '+2 sa' },
  ]

  const onSvgMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * width
    const min = geo.xMin + ((px - geo.padL) / geo.innerW) * (geo.xMax - geo.xMin)
    setHoverMin(Math.max(0, Math.min(horizonMin, min)))
  }

  return (
    <div ref={wrapRef} className="w-full">
      <div className="relative">
        {/* legend */}
        <div className="absolute right-1 top-0 z-10 flex items-center gap-3 text-[11px] text-faint">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0 w-4 border-t-2 border-cyan" />
            şu an
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-violet" />
            tahmin
          </span>
        </div>

        <svg
          width={width}
          height={height}
          className="block"
          role="img"
          aria-label="Kalkış zamanına göre tahmini yolculuk süresi grafiği"
          onMouseMove={onSvgMove}
          onMouseLeave={() => setHoverMin(null)}
        >
          {/* yatay grid */}
          {yTicks.map((sec) => (
            <g key={sec}>
              <line
                x1={geo.padL}
                x2={width - geo.padR}
                y1={geo.y(sec)}
                y2={geo.y(sec)}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 5"
              />
              <text x={geo.padL + 2} y={geo.y(sec) - 4} fill="#5B6B85" fontSize="10" fontFamily="'JetBrains Mono', monospace">
                {Math.round(sec / 60)} dk
              </text>
            </g>
          ))}

          {/* alan dolgusu */}
          <motion.path
            d={areaPath}
            fill="rgba(167,139,250,0.10)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduced ? 0 : 1.4, duration: reduced ? 0 : 0.4 }}
          />

          {/* geçmiş referans — düz cyan */}
          <motion.path
            d={pastPath}
            fill="none"
            stroke="#22D3EE"
            strokeWidth="2"
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />

          {/* tahmin — kesikli violet */}
          <motion.path
            d={forecastPath}
            fill="none"
            stroke="#A78BFA"
            strokeWidth="2"
            strokeDasharray="6 5"
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: reduced ? 0 : 0.9, duration: 0.7, ease: 'easeOut' }}
          />

          {/* şimdi noktası */}
          <circle cx={geo.x(0)} cy={geo.y(now.predictedDurationSec)} r="4.5" fill="#22D3EE" stroke="#070B14" strokeWidth="2" />

          {/* önerilen kalkış — emerald çizgi + bayrak */}
          {bestMin > 0 && (
            <g>
              <motion.line
                x1={geo.x(bestMin)}
                x2={geo.x(bestMin)}
                y1={geo.padT + 6}
                y2={geo.y(0)}
                stroke="#34D399"
                strokeWidth="1.5"
                strokeDasharray="2 3"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduced ? 0 : 1.5, duration: 0.3 }}
              />
              <motion.g
                initial={reduced ? false : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: reduced ? 0 : 1.5, type: 'spring', bounce: 0.5 }}
                style={{ transformOrigin: `${geo.x(bestMin)}px ${geo.padT}px` }}
              >
                <rect
                  x={Math.min(Math.max(geo.x(bestMin) - 44, 2), width - 104)}
                  y={2}
                  width="100"
                  height="20"
                  rx="10"
                  fill="#34D399"
                  fillOpacity="0.15"
                  stroke="#34D399"
                  strokeOpacity="0.6"
                />
                <text
                  x={Math.min(Math.max(geo.x(bestMin) - 44, 2), width - 104) + 50}
                  y={16}
                  textAnchor="middle"
                  fill="#34D399"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="'JetBrains Mono', monospace"
                >
                  {formatClock(best.time)} · {formatDuration(best.predictedDurationSec)}
                </text>
              </motion.g>
            </g>
          )}

          {/* slider cursor çizgisi */}
          {offsetMin > 0 && (
            <g>
              <line
                x1={geo.x(offsetMin)}
                x2={geo.x(offsetMin)}
                y1={geo.padT}
                y2={height - geo.padB}
                stroke="#EEF3FB"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              {offsetForecast && (
                <circle
                  cx={geo.x(offsetMin)}
                  cy={geo.y(offsetForecast.predictedDurationSec)}
                  r="4"
                  fill="#EEF3FB"
                  stroke="#070B14"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}

          {/* hover crosshair */}
          {hoverForecast && (
            <line
              x1={geo.x(hoverForecast.min)}
              x2={geo.x(hoverForecast.min)}
              y1={geo.padT}
              y2={height - geo.padB}
              stroke="#A78BFA"
              strokeOpacity="0.5"
              strokeWidth="1"
            />
          )}

          {/* x eksen etiketleri */}
          {xLabels.map(({ min, label }) => (
            <text
              key={min}
              x={geo.x(min)}
              y={height - 8}
              textAnchor="middle"
              fill="#5B6B85"
              fontSize="10"
              fontFamily="'JetBrains Mono', monospace"
            >
              {label}
            </text>
          ))}
        </svg>

        {/* hover tooltip baloncuğu */}
        {hoverForecast && (
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 whitespace-nowrap rounded-lg border border-ink-700 bg-ink-950/95 px-2.5 py-1.5 text-[11px] text-paper shadow-xl"
            style={{
              left: `${(geo.x(hoverForecast.min) / width) * 100}%`,
              top: geo.y(hoverForecast.forecast.predictedDurationSec) - 14,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <span className="font-mono">{formatClock(hoverForecast.forecast.time)}</span> çıkış →{' '}
            <span className="font-mono text-cyan">~{formatDuration(hoverForecast.forecast.predictedDurationSec)}</span>
            <span className="text-faint"> · {trafficTrendAt(new Date(hoverForecast.forecast.time))}</span>
          </div>
        )}
      </div>

      {/* zaman kaydırıcısı */}
      <div className="relative mt-1 px-1">
        <input
          type="range"
          min={0}
          max={horizonMin}
          step={stepMin}
          value={offsetMin}
          onChange={(e) => onOffsetChange(Number(e.target.value))}
          aria-label={`Kalkış zamanı kaydırıcısı, şu an ${formatOffset(offsetMin)}`}
          aria-valuetext={formatOffset(offsetMin)}
          className="yz-slider w-full"
        />
        <div
          className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded-md border border-ink-700 bg-ink-950 px-1.5 py-0.5 font-mono text-[10px] text-cyan"
          style={{ left: `${4 + (offsetMin / horizonMin) * 92}%` }}
        >
          {formatOffset(offsetMin)}
        </div>
      </div>
    </div>
  )
}
