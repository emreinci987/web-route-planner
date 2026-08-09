import { useRef } from 'react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Map, Route, ChartLine, ChevronDown } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(SplitText, useGSAP)

const CHIPS = [
  { id: 'webgl-harita', label: 'WebGL Harita', icon: Map },
  { id: 'routes-api', label: 'Routes API', icon: Route },
  { id: 'tahmin-modeli', label: 'Tahmin Modeli', icon: ChartLine },
]

/**
 * Section 1 — Hero (70vh)
 * Arka plan: blur'lu hero-map-poster + ink-950/70 overlay + noise.
 * Layout pt-16 taşıdığı için full-bleed arka plan -mt-16 ile opt-out eder.
 */
export default function Hero() {
  const root = useRef<HTMLElement>(null)
  const posterRef = useRef<HTMLImageElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

      tl.from('[data-nc="overline"]', { opacity: 0, y: 12, duration: 0.4 }, 0.05)

      const h1Split = new SplitText('[data-nc="h1"]', { type: 'words' })
      splits.push(h1Split)
      tl.from(h1Split.words, { y: 28, opacity: 0, stagger: 0.04, duration: 0.8 }, 0.15)

      const subSplit = new SplitText('[data-nc="sub"]', { type: 'words' })
      splits.push(subSplit)
      tl.from(subSplit.words, { y: 12, opacity: 0, stagger: 0.015, duration: 0.5 }, 0.55)

      tl.from(
        '[data-nc="chip"]',
        { scale: 0.92, opacity: 0, y: 10, stagger: 0.1, duration: 0.45, ease: 'back.out(1.6)' },
        0.7,
      )

      // poster hafif zoom-out, bir kez
      if (posterRef.current) {
        gsap.fromTo(posterRef.current, { scale: 1.06 }, { scale: 1, duration: 6, ease: 'none' })
      }

      return () => {
        splits.forEach((s) => s.revert())
        // React Strict Mode / HMR güvenliği: inline style kalıntılarını temizle
        gsap.set('[data-nc]', { clearProps: 'all' })
      }
    },
    { scope: root, dependencies: [reduced] },
  )

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <section
      ref={root}
      className="relative -mt-16 flex min-h-[70dvh] flex-col items-center justify-center overflow-hidden px-6 pb-16 pt-32 text-center"
    >
      {/* arka plan */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <img
          ref={posterRef}
          src="/hero-map-poster.png"
          alt=""
          className="h-full w-full scale-105 object-cover blur-[2px]"
        />
        <div className="absolute inset-0 bg-ink-950/70" />
        <div className="noise-overlay absolute inset-0 opacity-60" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(1200px 600px at 70% -10%, rgba(34,211,238,.14), transparent 60%), radial-gradient(900px 500px at 15% 110%, rgba(167,139,250,.10), transparent 60%)',
          }}
        />
      </div>

      <p
        data-nc="overline"
        className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan"
      >
        Teknoloji
      </p>
      <h1
        data-nc="h1"
        className="mt-4 max-w-5xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-paper md:text-6xl"
      >
        Harita gösterir, model <span className="text-gradient">geleceği</span> görür.
      </h1>
      <p data-nc="sub" className="mt-6 max-w-2xl text-base leading-relaxed text-mist md:text-lg">
        HTG üç katmanın birleşimi: WebGL ile akıcı bir vektör harita, Google Routes API ile
        hassas rota hesabı ve önümüzdeki iki saatin trafiğini tahmin eden bir zaman serisi modeli.
      </p>

      {/* katman chip'leri — anchor scroll */}
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            data-nc="chip"
            onClick={() => scrollTo(c.id)}
            className="group inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900/80 px-5 py-2.5 text-sm font-medium text-mist backdrop-blur transition hover:border-cyan/60 hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
          >
            <c.icon className="h-4 w-4 text-cyan" />
            {c.label}
            <ChevronDown className="h-3.5 w-3.5 text-faint transition-transform group-hover:translate-y-0.5" />
          </button>
        ))}
      </div>
    </section>
  )
}
