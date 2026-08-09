import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Signal, Cpu, ChartLine } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const
const N = 33 // 14:00 → 22:00, 15 dk adım
const START_H = 14
const hourAt = (i: number) => START_H + i * 0.25
const fmtTime = (h: number) => {
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

/** Deterministik demo eğrisi: akşam zirvesi + öğleden sonra omzu (dk) */
function baseCurve(day: number, h: number): number {
  const weekend = day >= 5
  const base = weekend ? 22 : 26
  const center = weekend ? 16.2 : 18.0
  const amp = weekend ? 7 : day === 4 ? 16.5 : 14
  const peak = amp * Math.exp(-((h - center) ** 2) / (2 * 1.05 ** 2))
  const shoulder = (weekend ? 2.5 : 5) * Math.exp(-((h - 15.1) ** 2) / (2 * 1.3 ** 2))
  return base + peak + shoulder
}
/** Gerçekleşen ortalama — küçük ölçüm dalgalanmalı */
function actualAt(day: number, i: number): number {
  const h = hourAt(i)
  return baseCurve(day, h) + 1.1 * Math.sin(h * 3.1 + day * 1.7) + 0.7 * Math.sin(h * 7.3 + day)
}
/** Model tahmini — yumuşatılmış eğri */
function predAt(day: number, i: number): number {
  const h = hourAt(i)
  return baseCurve(day, h) + 0.5 * Math.sin(h * 2.2 + day * 2.3)
}

// ---- grafik geometrisi ----
const W = 800
const H = 288
const PAD = { l: 46, r: 16, t: 26, b: 30 }
const MIN_V = 20
const MAX_V = 48
const xAt = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (N - 1)
const yAt = (v: number) => PAD.t + ((MAX_V - v) * (H - PAD.t - PAD.b)) / (MAX_V - MIN_V)

type Pt = { x: number; y: number }
function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return ''
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(pts.length - 1, i + 2)]
    const c1x = p1.x + (p2.x - p0.x) / 6
    const c1y = p1.y + (p2.y - p0.y) / 6
    const c2x = p2.x - (p3.x - p1.x) / 6
    const c2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }
  return d
}
function bandPath(upper: Pt[], lower: Pt[]): string {
  const fwd = smoothPath(upper)
  const rev = [...lower].reverse()
  let d = fwd
  for (let i = 1; i < rev.length; i++) d += ` L ${rev[i].x.toFixed(2)} ${rev[i].y.toFixed(2)}`
  return `${d} Z`
}

/** Dizi değerlerini 400ms ease-out ile tween'ler (eğri morph hissi) */
function useTweened(target: number[], duration: number, disabled: boolean): number[] {
  const [vals, setVals] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    if (disabled) {
      current.current = target
      return
    }
    const from = current.current
    if (from === target) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const e = 1 - Math.pow(1 - p, 3)
      const next = from.map((f, i) => f + (target[i] - f) * e)
      current.current = next
      setVals(next)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration, disabled])
  return disabled ? target : vals
}

const INFO_CARDS = [
  {
    icon: Signal,
    title: 'Girdi sinyalleri',
    desc: 'Canlı trafik süresi, saat/gün embedding’i, tatil takvimi, hava durumu (opsiyonel).',
  },
  {
    icon: Cpu,
    title: 'Model',
    desc: 'Gradient boosting + mevsimsel ayrıştırma; 2 saat ufuk, 5 dk adım; ±3 dk ortalama hata.',
  },
  {
    icon: ChartLine,
    title: 'Çıktı',
    desc: 'Her rota için süre eğrisi + "en iyi çıkış zamanı" ve beklenen kazanç (dk).',
  },
]

/**
 * Section 5 — Katman 3: Zaman Serisi Tahmin Modeli ⭐
 * Gün chip'leri + saat slider'ı ile canlı güncellenen interaktif demo grafiği.
 */
export default function ForecastModel() {
  const root = useRef<HTMLElement>(null)
  const chartRef = useRef<HTMLDivElement>(null)
  const actualPathRef = useRef<SVGPathElement>(null)
  const predPathRef = useRef<SVGPathElement>(null)
  const bandPathRef = useRef<SVGPathElement>(null)
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([])
  const reduced = useReducedMotion()

  const [day, setDay] = useState(4) // Cuma — en dramatik eğri
  const [nowIdx, setNowIdx] = useState(14) // 17:30
  const [drawn, setDrawn] = useState(false)

  const actualTarget = useMemo(() => Array.from({ length: N }, (_, i) => actualAt(day, i)), [day])
  const predTarget = useMemo(() => Array.from({ length: N }, (_, i) => predAt(day, i)), [day])
  const actual = useTweened(actualTarget, 400, reduced)
  const pred = useTweened(predTarget, 400, reduced)

  // öneri: [şimdi, şimdi+2sa] penceresinde tahmin minimumu
  const windowEnd = Math.min(nowIdx + 8, N - 1)
  let bestIdx = nowIdx
  for (let i = nowIdx; i <= windowEnd; i++) if (predTarget[i] < predTarget[bestIdx]) bestIdx = i
  const gain = predTarget[nowIdx] - predTarget[bestIdx]

  const actualD = useMemo(
    () => smoothPath(actual.map((v, i) => ({ x: xAt(i), y: yAt(v) }))),
    [actual],
  )
  const predD = useMemo(() => smoothPath(pred.map((v, i) => ({ x: xAt(i), y: yAt(v) }))), [pred])
  const bandD = useMemo(
    () =>
      bandPath(
        pred.map((v, i) => ({ x: xAt(i), y: yAt(v + 2.5) })),
        pred.map((v, i) => ({ x: xAt(i), y: yAt(v - 2.5) })),
      ),
    [pred],
  )

  // giriş: başlık + dash-draw
  useGSAP(
    () => {
      if (reduced) {
        setDrawn(true)
        return
      }
      const splits: SplitText[] = []
      const h2Split = new SplitText('[data-model="h2"]', { type: 'words' })
      splits.push(h2Split)
      gsap.from(h2Split.words, {
        y: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 78%', once: true },
      })

      // violet glow breathe (scrub)
      gsap.fromTo(
        '[data-model="glow"]',
        { opacity: 0.4 },
        {
          opacity: 0.8,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top 80%', end: 'bottom 40%', scrub: 0.6 },
        },
      )

      // grafik çizgileri dash-draw (trigger 70%, bir kez)
      const tl = gsap.timeline({
        scrollTrigger: { trigger: chartRef.current, start: 'top 70%', once: true },
        onComplete: () => setDrawn(true),
      })
      tl.fromTo(
        actualPathRef.current,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 1, ease: 'power1.inOut' },
      )
      tl.fromTo(
        predPathRef.current,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.8, ease: 'power1.inOut' },
        '-=0.5',
      )
      tl.fromTo(bandPathRef.current, { opacity: 0 }, { opacity: 1, duration: 0.5 }, '-=0.3')

      // alt bilgi kartları
      gsap.from('[data-model="card"]', {
        y: 32,
        opacity: 0,
        stagger: 0.12,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: '[data-model="cards"]', start: 'top 80%', once: true },
      })

      return () => {
        splits.forEach((s) => s.revert())
        gsap.set('[data-model]', { clearProps: 'all' })
      }
    },
    { scope: root, dependencies: [reduced] },
  )

  // gün chip'leri klavye navigasyonu (radiogroup)
  const onChipKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let next = idx
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % DAYS.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + DAYS.length) % DAYS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = DAYS.length - 1
    else return
    e.preventDefault()
    setDay(next)
    chipRefs.current[next]?.focus()
  }

  const bestX = xAt(bestIdx)
  const flagX = Math.min(Math.max(bestX, PAD.l + 46), W - PAD.r - 46)

  return (
    <section ref={root} id="tahmin-modeli" className="relative scroll-mt-16 overflow-hidden">
      {/* violet radial glow */}
      <div
        data-model="glow"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(900px 480px at 50% 30%, rgba(167,139,250,.12), transparent 65%)',
        }}
      />
      <div className="relative mx-auto max-w-7xl px-6 py-16 md:py-24">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet">
            Katman 03 — Tahmin
          </p>
          <h2
            data-model="h2"
            className="mx-auto mt-3 max-w-3xl text-balance font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]"
          >
            Trafik <span className="text-gradient">tekrar eder</span>. Biz de örüntüyü okuruz.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-mist md:text-lg">
            Her gün 17:00–19:00 arası aynı köprü tıkanır. Model; haftanın günü, saat, mevsim ve
            canlı trafik sinyalini birleştirerek önümüzdeki 2 saat için 5 dakika çözünürlüklü süre
            eğrisi üretir. Gradient-boosted ağaçlar + mevsimsel bileşen; hafif, hızlı ve tarayıcıda
            çalışacak kadar kompakt.
          </p>
        </div>

        {/* interaktif demo grafiği */}
        <div
          ref={chartRef}
          className="mt-10 rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-4 md:p-6"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* gün seçici — radiogroup */}
            <div role="radiogroup" aria-label="Haftanın günü" className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <button
                  key={d}
                  ref={(el) => {
                    chipRefs.current[i] = el
                  }}
                  type="button"
                  role="radio"
                  aria-checked={day === i}
                  tabIndex={day === i ? 0 : -1}
                  onClick={() => setDay(i)}
                  onKeyDown={(e) => onChipKeyDown(e, i)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan',
                    day === i
                      ? 'border-cyan/60 bg-cyan/10 text-cyan'
                      : 'border-ink-700 bg-ink-800 text-mist hover:text-paper',
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
            {/* legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-faint" aria-hidden="true">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-5 rounded bg-cyan" /> Gerçekleşen ort.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0 w-5 border-t-2 border-dashed border-violet" /> Model tahmini
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-5 rounded-sm bg-violet/10" /> Güven bandı
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-0.5 bg-emerald" /> En iyi çıkış
              </span>
            </div>
          </div>

          {/* grafik */}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="mt-4 h-72 w-full"
            role="img"
            aria-label={`${DAYS[day]} günü tahmini yolculuk süresi eğrisi. Önerilen çıkış ${fmtTime(hourAt(bestIdx))}, yaklaşık ${Math.round(predTarget[bestIdx])} dakika.`}
            preserveAspectRatio="none"
          >
            {/* yatay grid + eksen etiketleri */}
            {[24, 32, 40, 48].map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={W - PAD.r} y1={yAt(v)} y2={yAt(v)} stroke="#1B2740" strokeWidth="1" />
                <text x={PAD.l - 8} y={yAt(v) + 4} textAnchor="end" fill="#5B6B85" fontSize="11" fontFamily="'JetBrains Mono', monospace">
                  {v}
                </text>
              </g>
            ))}
            {[14, 16, 18, 20, 22].map((h) => (
              <text
                key={h}
                x={xAt((h - START_H) * 4)}
                y={H - 8}
                textAnchor="middle"
                fill="#5B6B85"
                fontSize="11"
                fontFamily="'JetBrains Mono', monospace"
              >
                {fmtTime(h)}
              </text>
            ))}

            {/* güven bandı */}
            <path ref={bandPathRef} d={bandD} fill="rgba(167,139,250,0.1)" opacity={reduced ? 1 : 1} />

            {/* gerçekleşen ortalama (cyan düz) */}
            <path
              ref={actualPathRef}
              d={actualD}
              fill="none"
              stroke="#22D3EE"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={drawn ? 'none' : '1 1'}
              strokeDashoffset={reduced ? 0 : undefined}
            />
            {/* model tahmini (violet kesikli) */}
            <path
              ref={predPathRef}
              d={predD}
              fill="none"
              stroke="#A78BFA"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={drawn ? '0.018 0.012' : '1 1'}
              strokeDashoffset={reduced ? 0 : undefined}
            />

            {/* şimdi çizgisi */}
            <line
              x1={xAt(nowIdx)}
              x2={xAt(nowIdx)}
              y1={PAD.t}
              y2={H - PAD.b}
              stroke="#5B6B85"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            <text x={xAt(nowIdx)} y={PAD.t - 8} textAnchor="middle" fill="#9AA8C0" fontSize="10" fontFamily="'JetBrains Mono', monospace">
              şimdi
            </text>

            {/* en iyi çıkış */}
            <line
              x1={bestX}
              x2={bestX}
              y1={PAD.t}
              y2={H - PAD.b}
              stroke="#34D399"
              strokeWidth="1.5"
              strokeDasharray="2 4"
            />
            <circle cx={bestX} cy={yAt(pred[bestIdx])} r="4.5" fill="#34D399" stroke="#070B14" strokeWidth="2" />
            <g>
              <rect x={flagX - 46} y={PAD.t - 2} width="92" height="20" rx="10" fill="rgba(52,211,153,0.14)" stroke="rgba(52,211,153,0.4)" />
              <text x={flagX} y={PAD.t + 12} textAnchor="middle" fill="#34D399" fontSize="11" fontWeight="600" fontFamily="'JetBrains Mono', monospace">
                EN İYİ {fmtTime(hourAt(bestIdx))}
              </text>
            </g>
          </svg>

          {/* saat senaryosu slider'ı */}
          <div className="mt-5 flex flex-col gap-2 md:flex-row md:items-center md:gap-6">
            <label
              id="scenario-label"
              className="shrink-0 font-mono text-xs text-mist"
            >
              Senaryo: <span className="text-paper">{fmtTime(hourAt(nowIdx))}</span>’de yola çıkmayı
              düşünüyorsun
            </label>
            <Slider
              aria-labelledby="scenario-label"
              min={0}
              max={24}
              step={1}
              value={[nowIdx]}
              onValueChange={(v) => setNowIdx(v[0])}
              className="md:max-w-sm"
            />
          </div>

          {/* canlı öneri özeti */}
          <p aria-live="polite" className="mt-3 font-mono text-sm">
            {gain >= 1 ? (
              <span className="text-emerald">
                {fmtTime(hourAt(bestIdx))}’te çık: {Math.round(predTarget[bestIdx])} dk — şimdi
                çıkmaktan {Math.round(gain)} dk kazanç
              </span>
            ) : (
              <span className="text-cyan">
                Şimdi çıkmak en iyisi: {Math.round(predTarget[nowIdx])} dk — eğri ileride düşmüyor
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-faint">İstanbul · Boğaz Köprüsü güzergâhı örneği</p>

          {/* eğri değerleri — ekran okuyucu tablosu */}
          <table className="sr-only">
            <caption>
              {DAYS[day]} günü saatlik süre değerleri (dakika)
            </caption>
            <thead>
              <tr>
                <th>Saat</th>
                <th>Gerçekleşen ortalama</th>
                <th>Model tahmini</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 9 }, (_, k) => k * 4).map((i) => (
                <tr key={i}>
                  <td>{fmtTime(hourAt(i))}</td>
                  <td>{Math.round(actualTarget[i])} dk</td>
                  <td>{Math.round(predTarget[i])} dk</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* alt bilgi kartları */}
        <div data-model="cards" className="mt-8 grid gap-4 md:grid-cols-3">
          {INFO_CARDS.map((c) => (
            <div
              key={c.title}
              data-model="card"
              className="rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-violet">
                <c.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-paper">{c.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-mist">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
