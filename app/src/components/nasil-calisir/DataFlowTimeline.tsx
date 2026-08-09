import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Send, Route, ChartLine, MonitorCheck } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

const STOPS = [
  { icon: Send, time: 'T+0 ms', title: 'İstek atıldı', desc: 'Places koordinatları hazır.' },
  { icon: Route, time: '+120 ms', title: 'Rotalar', desc: 'computeRoutes: 3 alternatif + trafikli süreler.' },
  { icon: ChartLine, time: '+80 ms', title: 'Tahmin eğrisi', desc: 'Model 2 saatlik süre eğrisini üretir.' },
  { icon: MonitorCheck, time: '+50 ms', title: 'Ekranda', desc: 'WebGL harita çizer, öneri rozetlenir.' },
]

/**
 * Section 6 — Veri Akışı Zaman Çizelgesi
 * Desktop'ta yatay, mobilde dikey; çizgi scrub ile ilerler, node'lar sırayla pop.
 */
export default function DataFlowTimeline() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []

      const h3Split = new SplitText('[data-flow="h3"]', { type: 'words' })
      splits.push(h3Split)
      gsap.from(h3Split.words, {
        y: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: '[data-flow="track"]',
          start: 'top 75%',
          end: 'bottom 45%',
          scrub: 0.6,
        },
      })
      tl.fromTo('[data-flow="line-h"]', { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: 1 }, 0)
      tl.fromTo('[data-flow="line-v"]', { scaleY: 0 }, { scaleY: 1, ease: 'none', duration: 1 }, 0)
      tl.from(
        '[data-flow="node"]',
        { scale: 0, opacity: 0, ease: 'back.out(2)', duration: 0.18, stagger: 0.25 },
        0.05,
      )

      return () => {
        splits.forEach((s) => s.revert())
        gsap.set('[data-flow]', { clearProps: 'all' })
      }
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="border-t border-ink-700/50 bg-ink-900/30">
      <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <h3
          data-flow="h3"
          className="mx-auto max-w-3xl text-balance text-center font-display text-2xl font-semibold leading-[1.25] tracking-[-0.01em] text-paper md:text-3xl"
        >
          İki nokta girdikten <span className="text-gradient">yarım saniye</span> sonra tahmin
          ekranında.
        </h3>

        <div data-flow="track" className="relative mt-14">
          {/* yatay çizgi (desktop) */}
          <div
            data-flow="line-h"
            aria-hidden="true"
            className="absolute left-[12%] right-[12%] top-6 hidden h-px origin-left bg-gradient-to-r from-cyan via-violet to-emerald md:block"
          />
          {/* dikey çizgi (mobil) */}
          <div
            data-flow="line-v"
            aria-hidden="true"
            className="absolute bottom-8 left-6 top-8 w-px origin-top bg-gradient-to-b from-cyan via-violet to-emerald md:hidden"
          />

          <ol className="relative grid gap-10 md:grid-cols-4 md:gap-4">
            {STOPS.map((s) => (
              <li key={s.title} className="flex gap-5 md:flex-col md:items-center md:text-center">
                <div
                  data-flow="node"
                  className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-cyan/40 bg-ink-900 text-cyan"
                >
                  {!reduced && (
                    <span
                      aria-hidden="true"
                      className="animate-pulse-ring absolute inset-0 rounded-full border border-cyan/50"
                    />
                  )}
                  <s.icon className="h-5 w-5" />
                </div>
                <div className="md:mt-4">
                  <p className="font-mono text-xs font-semibold text-cyan">{s.time}</p>
                  <h4 className="mt-1 font-display text-base font-semibold text-paper">{s.title}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-mist">{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-12 text-center font-mono text-sm text-faint">
          Toplam ≈ <span className="text-emerald">250 ms</span> — istekten tahmin ekranına
        </p>
      </div>
    </section>
  )
}
