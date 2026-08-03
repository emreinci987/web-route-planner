import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const STATS = [
  { value: 18, prefix: '%', suffix: '', caption: 'ortalama zaman kazancı' },
  { value: 2, prefix: '', suffix: ' sa', caption: 'tahmin ufku' },
  { value: 5, prefix: '', suffix: ' dk', caption: 'tahmin çözünürlüğü' },
  { value: 3, prefix: '', suffix: '', caption: 'alternatif rota' },
]

/** Görünür olunca 0'dan hedefe sayan mono sayı (1.2s, tabular-nums) */
function CountUp({ value, prefix, suffix }: { value: number; prefix: string; suffix: string }) {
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
      { threshold: 0.75 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || !started) return
    if (reduced) {
      el.textContent = `${prefix}${value}${suffix}`
      return
    }
    let raf = 0
    const t0 = performance.now()
    const D = 1200
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / D)
      const eased = 1 - Math.pow(1 - p, 4)
      el.textContent = `${prefix}${Math.round(eased * value)}${suffix}`
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [started, reduced, value, prefix, suffix])

  return (
    <span ref={ref} className="tabular">
      {prefix}0{suffix}
    </span>
  )
}

export default function Stats() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('[data-stat]', {
        y: 24,
        opacity: 0,
        stagger: 0.1,
        duration: 0.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
      })
      gsap.fromTo(
        '[data-stats="line"]',
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top 80%', end: 'bottom 40%', scrub: true },
        },
      )
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="bg-map-grid relative border-t border-ink-700/60 py-16 md:py-20">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-10 px-6 lg:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.caption} data-stat className="text-center lg:text-left">
            <p className="font-mono text-4xl font-semibold text-paper md:text-5xl">
              <CountUp value={s.value} prefix={s.prefix} suffix={s.suffix} />
            </p>
            <p className="mt-2 text-sm font-medium tracking-[0.01em] text-mist">{s.caption}</p>
          </div>
        ))}
      </div>
      <div
        data-stats="line"
        className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-emerald/70"
        aria-hidden="true"
      />
    </section>
  )
}
