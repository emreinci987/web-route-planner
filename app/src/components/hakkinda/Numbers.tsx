import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

type Stat = {
  target: number
  decimals?: number
  prefix?: string
  suffix?: string
  caption: string
}

const STATS: Stat[] = [
  { target: 1.2, decimals: 1, suffix: ' M', caption: 'hesaplanan rota senaryosu' },
  { target: 87, prefix: '%', caption: 'ortalama tahmin güveni' },
  { target: 200, suffix: ' ms', caption: 'uçtan uca öneri süresi' },
  { target: 34, suffix: ' şehir', caption: 'aktif trafik verisi' },
]

function format(stat: Stat, v: number): string {
  const num = stat.decimals
    ? v.toFixed(stat.decimals).replace('.', ',')
    : String(Math.round(v))
  return `${stat.prefix ?? ''}${num}${stat.suffix ?? ''}`
}

/** Görünür olunca 0'dan hedefe sayan mono değer (1.2s, tabular-nums, TR ondalık virgülü) */
function CountUp({ stat }: { stat: Stat }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [started, setStarted] = useState(false)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver !== 'function') {
      const rafId = requestAnimationFrame(() => setStarted(true))
      return () => cancelAnimationFrame(rafId)
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true)
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || !started) return
    if (reduced) {
      el.textContent = format(stat, stat.target)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const D = 1200
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / D)
      const eased = 1 - Math.pow(1 - p, 4)
      el.textContent = format(stat, eased * stat.target)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [started, reduced, stat])

  return (
    <span ref={ref} className="tabular">
      {format(stat, 0)}
    </span>
  )
}

/**
 * Section 4 — Rakamlarla (40vh)
 * 4'lü grid; count-up 1.2s (mono), kartlar stagger 0.1s fade-up.
 */
export default function Numbers() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('[data-number]', {
        y: 24,
        opacity: 0,
        stagger: 0.1,
        duration: 0.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="border-y border-ink-700/60 bg-ink-900/40 py-16 md:py-20">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">
          Rakamlarla YolZeka
        </h2>
        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.caption} data-number className="flex flex-col">
              <dt className="order-2 mt-2 text-sm font-medium text-mist">{stat.caption}</dt>
              <dd className="font-mono text-3xl font-semibold leading-[1.1] tracking-[-0.01em] text-paper sm:text-4xl">
                <CountUp stat={stat} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
