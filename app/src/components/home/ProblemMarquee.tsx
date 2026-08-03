import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { CircleDot, MapPin } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const SCENARIOS = [
  { from: 'Kadıköy', to: 'Beşiktaş', now: 41, later: 29, wait: 20, gain: 12 },
  { from: 'Ataşehir', to: 'Havalimanı', now: 58, later: 44, wait: 45, gain: 14 },
  { from: 'Çankaya', to: 'Kızılay', now: 26, later: 19, wait: 15, gain: 7 },
]

function ScenarioCard({ s }: { s: (typeof SCENARIOS)[number] }) {
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-800 p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-paper">
        <CircleDot className="h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
        {s.from}
        <span className="text-faint">→</span>
        <MapPin className="h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
        {s.to}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="font-mono text-sm tabular text-mist">
          Şimdi <span className="text-paper">{s.now} dk</span>
          <span className="text-faint"> / {s.wait} dk sonra </span>
          <span className="text-cyan">{s.later} dk</span>
        </p>
        <span className="shrink-0 rounded-full bg-emerald/15 px-2.5 py-0.5 text-xs font-semibold text-emerald">
          {s.gain} dk kazan
        </span>
      </div>
    </div>
  )
}

export default function ProblemMarquee() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('[data-pm="text"]', {
        x: -30,
        opacity: 0,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
      gsap.from('[data-pm="band"]', {
        opacity: 0,
        duration: 0.5,
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  // seamless loop için liste iki kez
  const loop = [...SCENARIOS, ...SCENARIOS, ...SCENARIOS, ...SCENARIOS]

  return (
    <section ref={root} id="neden" className="border-t border-ink-700/60 py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-2 md:items-center">
        {/* Sol sticky metin */}
        <div data-pm="text" className="md:sticky md:top-28 md:self-start">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
            Neden YolZeka?
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]">
            Trafiğe <span className="text-gradient">tahminle</span> karşılık ver.
          </h2>
          <p className="mt-4 max-w-md text-base leading-[1.65] text-mist md:text-lg">
            Klasik navigasyon sana <em className="not-italic text-paper">şu anı</em> söyler.
            YolZeka, Google Routes API verisini zaman serisi modeliyle harmanlayıp{' '}
            <em className="not-italic text-paper">bir sonraki iki saati</em> tahmin eder.
          </p>
        </div>

        {/* Sağ akan senaryo bandı */}
        <div data-pm="band" className="relative h-[340px] overflow-hidden" aria-hidden="true">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-ink-950 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-ink-950 to-transparent" />
          <div className="flex flex-col gap-4 animate-marquee-y hover:[animation-play-state:paused]">
            {loop.map((s, i) => (
              <ScenarioCard key={`${s.from}-${i}`} s={s} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
