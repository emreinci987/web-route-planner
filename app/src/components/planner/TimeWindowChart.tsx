import { useEffect, useMemo, useRef, useState } from 'react'
import { formatClock, formatDuration } from '@/lib/format'
import { trafficTrendAt } from '@/lib/predict/trafficModel'
import type { DepartureForecast } from '@/lib/types'

export interface TimeWindowChartProps {
  /** ±90 dk pencere, 15 dk adım — 13 nokta */
  forecasts: DepartureForecast[]
  /** Kullanıcının planladığı çıkış anı */
  anchor: Date
  /** Pencerenin en hızlı kalkışı (min süre) */
  best: DepartureForecast
}

interface Geo {
  padL: number
  padR: number
  padT: number
  padB: number
  innerW: number
  innerH: number
  yMin: number
  yMax: number
  x: (i: number) => number
  y: (sec: number) => number
}

function buildGeo(width: number, height: number, forecasts: DepartureForecast[]): Geo {
  const padL = 34
  const padR = 10
  const padT = 30
  const padB = 24
  const innerW = Math.max(10, width - padL - padR)
  const innerH = Math.max(10, height - padT - padB)
  let min = Infinity
  let max = -Infinity
  for (const f of forecasts) {
    if (f.predictedDurationSec < min) min = f.predictedDurationSec
    if (f.predictedDurationSec > max) max = f.predictedDurationSec
  }
  // süre varyasyonunu görünür kılmak için domain'e odaklan (±%12 pay)
  const span = Math.max(60, max - min)
  const yMin = Math.max(0, min - span * 0.25)
  const yMax = max + span * 0.2
  return {
    padL,
    padR,
    padT,
    padB,
    innerW,
    innerH,
    yMin,
    yMax,
    x: (i) => padL + (i / Math.max(1, forecasts.length - 1)) * innerW,
    y: (sec) => padT + innerH * (1 - (sec - yMin) / (yMax - yMin)),
  }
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

const MONO = "'JetBrains Mono', monospace"

/**
 * Planlanan çıkış saati etrafındaki ±90 dk pencerede, 15 dk aralıklarla
 * tahmini yolculuk süresi grafiği. X: kalkış saati (HH:mm), Y: süre (dk).
 * En düşük nokta (en hızlı kalkış) emerald ile vurgulanır.
 */
export default function TimeWindowChart({ forecasts, anchor, best }: TimeWindowChartProps) {
  const [wrapRef, width] = useMeasure<HTMLDivElement>()
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const height = width < 400 ? 240 : 300
  const geo = useMemo(() => buildGeo(width, height, forecasts), [width, height, forecasts])

  const anchorIdx = useMemo(() => {
    let idx = 0
    let dBest = Infinity
    forecasts.forEach((f, i) => {
      const d = Math.abs(new Date(f.time).getTime() - anchor.getTime())
      if (d < dBest) {
        dBest = d
        idx = i
      }
    })
    return idx
  }, [forecasts, anchor])

  const bestIdx = useMemo(
    () => forecasts.findIndex((f) => f.time === best.time),
    [forecasts, best],
  )

  const path = useMemo(() => {
    return forecasts
      .map((f, i) => `${i === 0 ? 'M' : 'L'} ${geo.x(i).toFixed(1)} ${geo.y(f.predictedDurationSec).toFixed(1)}`)
      .join(' ')
  }, [forecasts, geo])

  if (forecasts.length < 2) return null

  const yTicks = [0.2, 0.5, 0.8]
    .map((r) => geo.yMin + (geo.yMax - geo.yMin) * r)
    // düz serilerde aynı "N dk" etiketi tekrarlanmasın
    .filter((sec, i, arr) => arr.findIndex((s) => Math.round(s / 60) === Math.round(sec / 60)) === i)
  const labelEvery = width < 420 ? 2 : 1
  const anchorPoint = forecasts[anchorIdx]!

  const onSvgMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * width
    const idx = Math.round(((px - geo.padL) / geo.innerW) * (forecasts.length - 1))
    setHoverIdx(Math.max(0, Math.min(forecasts.length - 1, idx)))
  }

  const bestPillX = Math.min(Math.max(geo.x(bestIdx) - 56, 2), width - 116)

  return (
    <div ref={wrapRef} className="w-full">
      <div className="relative">
        {/* legend */}
        <div className="absolute right-1 top-0 z-10 flex items-center gap-3 text-[11px] text-faint">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0 w-4 border-t-2 border-violet" />
            tahmin
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald" />
            en hızlı
          </span>
        </div>

        <svg
          width={width}
          height={height}
          className="block"
          role="img"
          aria-label="Planlanan çıkış saati etrafında 15 dakika aralıklarla tahmini yolculuk süresi grafiği"
          onMouseMove={onSvgMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* yatay grid + dk etiketleri */}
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
              <text x={2} y={geo.y(sec) + 3} fill="#5B6B85" fontSize="10" fontFamily={MONO}>
                {Math.round(sec / 60)} dk
              </text>
            </g>
          ))}

          {/* alan dolgusu */}
          <path
            d={`${path} L ${geo.x(forecasts.length - 1).toFixed(1)} ${geo.y(geo.yMin)} L ${geo.x(0).toFixed(1)} ${geo.y(geo.yMin)} Z`}
            fill="rgba(167,139,250,0.10)"
          />

          {/* tahmin çizgisi */}
          <path d={path} fill="none" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" />

          {/* 15 dk nokta işaretleri */}
          {forecasts.map((f, i) =>
            i === bestIdx ? null : (
              <circle
                key={f.time}
                cx={geo.x(i)}
                cy={geo.y(f.predictedDurationSec)}
                r={i === hoverIdx ? 4 : 2.5}
                fill={i === anchorIdx ? '#A78BFA' : '#0B1220'}
                stroke="#A78BFA"
                strokeWidth="1.5"
              />
            ),
          )}

          {/* planlanan saat — violet dikey çizgi + pill */}
          <line
            x1={geo.x(anchorIdx)}
            x2={geo.x(anchorIdx)}
            y1={geo.padT}
            y2={height - geo.padB}
            stroke="#A78BFA"
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <text
            x={Math.min(Math.max(geo.x(anchorIdx), 44), width - 44)}
            y={12}
            textAnchor="middle"
            fill="#A78BFA"
            fontSize="10.5"
            fontWeight="600"
            fontFamily={MONO}
          >
            Planın {formatClock(anchorPoint.time)}
          </text>

          {/* en hızlı nokta — emerald glow + pill */}
          {bestIdx >= 0 && (
            <g>
              <circle
                cx={geo.x(bestIdx)}
                cy={geo.y(best.predictedDurationSec)}
                r="9"
                fill="#34D399"
                fillOpacity="0.2"
              />
              <circle
                cx={geo.x(bestIdx)}
                cy={geo.y(best.predictedDurationSec)}
                r="4.5"
                fill="#34D399"
                stroke="#070B14"
                strokeWidth="2"
              />
              <rect
                x={bestPillX}
                y={height - geo.padB - 42 > geo.y(best.predictedDurationSec) ? geo.y(best.predictedDurationSec) - 34 : 18}
                width="114"
                height="19"
                rx="9.5"
                fill="#34D399"
                fillOpacity="0.14"
                stroke="#34D399"
                strokeOpacity="0.6"
              />
              <text
                x={bestPillX + 57}
                y={(height - geo.padB - 42 > geo.y(best.predictedDurationSec) ? geo.y(best.predictedDurationSec) - 34 : 18) + 13}
                textAnchor="middle"
                fill="#34D399"
                fontSize="10"
                fontWeight="700"
                fontFamily={MONO}
              >
                EN HIZLI {formatClock(best.time)} · {formatDuration(best.predictedDurationSec)}
              </text>
            </g>
          )}

          {/* hover crosshair */}
          {hoverIdx !== null && forecasts[hoverIdx] && (
            <line
              x1={geo.x(hoverIdx)}
              x2={geo.x(hoverIdx)}
              y1={geo.padT}
              y2={height - geo.padB}
              stroke="#EEF3FB"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
          )}

          {/* x ekseni — HH:mm etiketleri */}
          {forecasts.map((f, i) =>
            i % labelEvery === 0 ? (
              <text
                key={f.time}
                x={geo.x(i)}
                y={height - 6}
                textAnchor="middle"
                fill={i === anchorIdx ? '#A78BFA' : '#5B6B85'}
                fontSize="9.5"
                fontFamily={MONO}
              >
                {formatClock(f.time)}
              </text>
            ) : null,
          )}
        </svg>

        {/* hover tooltip */}
        {hoverIdx !== null && forecasts[hoverIdx] && (
          <div
            className="pointer-events-none absolute z-20 whitespace-nowrap rounded-lg border border-ink-700 bg-ink-950/95 px-2.5 py-1.5 text-[11px] text-paper shadow-xl"
            style={{
              left: `${(geo.x(hoverIdx) / width) * 100}%`,
              top: geo.y(forecasts[hoverIdx]!.predictedDurationSec) - 12,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <span className="font-mono">{formatClock(forecasts[hoverIdx]!.time)}</span> çıkış →{' '}
            <span className="font-mono text-cyan">
              ~{formatDuration(forecasts[hoverIdx]!.predictedDurationSec)}
            </span>
            <span className="text-faint"> · {trafficTrendAt(new Date(forecasts[hoverIdx]!.time))}</span>
          </div>
        )}
      </div>
    </div>
  )
}
