import { useRef } from 'react'
import { Link } from 'react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { ArrowRight } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

/** Arka planda akan dekoratif rota SVG loop'u */
function FlowingRoute() {
  return (
    <svg
      viewBox="0 0 1400 400"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M -20 320 C 260 300, 400 160, 680 190 C 960 220, 1100 90, 1420 60"
        stroke="url(#nc-cta-grad)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1200"
        className="animate-route-dash"
        opacity="0.4"
      />
      <circle cx="30" cy="314" r="6" fill="#22D3EE" opacity="0.7" />
      <circle cx="1370" cy="64" r="6" fill="#34D399" opacity="0.7" />
      <defs>
        <linearGradient id="nc-cta-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#22D3EE" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/** Section 7 — CTA şeridi */
export default function CtaBand() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []

      const h2Split = new SplitText('[data-nccta="h2"]', { type: 'words' })
      splits.push(h2Split)
      gsap.from(h2Split.words, {
        y: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
      gsap.from('[data-nccta="btn"]', {
        y: 16,
        opacity: 0,
        stagger: 0.08,
        duration: 0.5,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 75%', once: true },
      })

      return () => {
        splits.forEach((s) => s.revert())
        gsap.set('[data-nccta]', { clearProps: 'all' })
      }
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="relative overflow-hidden">
      <FlowingRoute />
      <div className="relative mx-auto flex min-h-[50dvh] max-w-3xl flex-col items-center justify-center px-6 py-16 text-center md:py-24">
        <h2
          data-nccta="h2"
          className="text-balance font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]"
        >
          Merak ettiğin şey <span className="text-gradient">tahminde</span> mi?
        </h2>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-mist md:text-lg">
          Planlayıcıda canlı dene, ya da hangi API'leri bağlaman gerektiğini SSS sayfasından öğren.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            data-nccta="btn"
            to="/planla"
            className="bg-cta bg-cta-hover inline-flex items-center gap-2 rounded-full px-7 py-3 font-semibold text-ink-950 shadow-glow transition active:scale-[0.97]"
          >
            Planlayıcıyı Aç
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            data-nccta="btn"
            to="/sss"
            className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800 px-7 py-3 font-semibold text-paper transition hover:border-cyan/50 hover:text-cyan active:scale-[0.97]"
          >
            API Rehberi
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
