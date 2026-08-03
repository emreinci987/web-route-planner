import { useRef } from 'react'
import { Link } from 'react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { ArrowRight } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

/** Arka planda akan büyük dekoratif rota SVG'si */
function BigRoute() {
  return (
    <svg
      viewBox="0 0 1400 500"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M -20 420 C 250 400, 380 220, 640 250 C 900 280, 1050 120, 1420 90"
        stroke="url(#cta-route-grad)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1200"
        className="animate-route-dash"
        opacity="0.5"
      />
      <circle cx="30" cy="414" r="6" fill="#22D3EE" opacity="0.7" />
      <circle cx="1370" cy="94" r="6" fill="#34D399" opacity="0.7" />
      <defs>
        <linearGradient id="cta-route-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#22D3EE" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export default function FinalCta() {
  const root = useRef<HTMLElement>(null)
  const routeWrap = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []
      const titleSplit = new SplitText('[data-cta="title"]', { type: 'words' })
      splits.push(titleSplit)
      gsap.from(titleSplit.words, {
        y: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
      // rota çizgisi scroll'a bağlı belirir
      gsap.fromTo(
        routeWrap.current,
        { opacity: 0.15 },
        {
          opacity: 1,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top 90%', end: 'center center', scrub: true },
        },
      )
      return () => splits.forEach((s) => s.revert())
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="relative overflow-hidden border-t border-ink-700/60 py-24 md:py-36">
      {/* radial cyan glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(700px 340px at 50% 55%, rgba(34,211,238,0.14), transparent 65%)',
        }}
        aria-hidden="true"
      />
      <div ref={routeWrap} className="absolute inset-0 opacity-40">
        <BigRoute />
      </div>

      <div className="relative mx-auto max-w-3xl px-6 text-center">
        <h2
          data-cta="title"
          className="font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]"
        >
          Bir sonraki yolculuğunda <span className="text-gradient">trafik sana uysun.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-mist">
          API anahtarın hazırsa 2 dakikada başla. Değilse SSS sayfamızda adım adım anlattık.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-5">
          <Link
            to="/planla"
            className="bg-cta bg-cta-hover animate-glow-pulse inline-flex items-center gap-2 rounded-full px-8 py-4 font-semibold text-ink-950 transition active:scale-[0.97]"
          >
            Rota Planla
            <ArrowRight className="h-5 w-5" />
          </Link>
          <Link
            to="/sss"
            className="text-sm font-medium text-mist underline decoration-ink-700 underline-offset-4 transition-colors hover:text-cyan hover:decoration-cyan"
          >
            Hangi API'ler gerekli? →
          </Link>
        </div>
      </div>
    </section>
  )
}
