import { useRef } from 'react'
import { Link } from 'react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowRight, Github } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

/** Arka planda akan rota SVG loop'u */
function FlowingRoute() {
  return (
    <svg
      viewBox="0 0 1400 300"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M -20 240 C 280 220, 420 120, 700 150 C 980 180, 1120 70, 1420 50"
        stroke="url(#sss-cta-grad)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1200"
        className="animate-route-dash"
        opacity="0.35"
      />
      <defs>
        <linearGradient id="sss-cta-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#22D3EE" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/** Section 4 — Hâlâ takıldın mı? CTA */
export default function CtaSection() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('[data-ssscta="in"]', {
        y: 20,
        opacity: 0,
        stagger: 0.08,
        duration: 0.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="relative overflow-hidden border-t border-ink-700/50">
      <FlowingRoute />
      <div className="relative mx-auto flex min-h-[40dvh] max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
        <h3
          data-ssscta="in"
          className="font-display text-2xl font-semibold leading-[1.25] tracking-[-0.01em] text-paper md:text-3xl"
        >
          Cevabını bulamadın mı?
        </h3>
        <div data-ssscta="in" className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="https://github.com/yolzeka/yolzeka/issues/new"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800 px-7 py-3 font-semibold text-paper transition hover:border-cyan/50 hover:text-cyan active:scale-[0.97]"
          >
            <Github className="h-4 w-4" />
            GitHub Issue aç
          </a>
          <Link
            to="/planla"
            className="bg-cta bg-cta-hover inline-flex items-center gap-2 rounded-full px-7 py-3 font-semibold text-ink-950 shadow-glow transition active:scale-[0.97]"
          >
            Planlayıcıya dön
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
