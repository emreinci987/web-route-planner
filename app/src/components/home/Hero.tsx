import { useRef } from 'react'
import { Link } from 'react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { ArrowRight, ChevronDown, MoveRight } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { fixGradientSplitWords } from '@/lib/splitTextGradient'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

/** Mini tahmin sparkline'ı (violet kesikli) */
function Sparkline() {
  return (
    <svg viewBox="0 0 260 40" className="h-10 w-full" fill="none" aria-hidden="true">
      <path
        d="M 4 30 C 30 30, 45 22, 70 24 C 95 26, 110 34, 135 30 C 160 26, 175 12, 205 12 C 225 12, 245 16, 256 14"
        stroke="#A78BFA"
        strokeWidth="2"
        strokeDasharray="6 5"
        strokeLinecap="round"
      />
      <line x1="205" y1="4" x2="205" y2="36" stroke="#34D399" strokeWidth="1.5" strokeDasharray="2 4" />
      <circle cx="205" cy="12" r="3.5" fill="#34D399" />
    </svg>
  )
}

/** Harita üzerinde sürekli çizilip sönümlenen rota çizgisi (dash loop) */
function HeroRouteLine() {
  return (
    <svg
      viewBox="0 0 1200 675"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M 90 560 C 320 420, 470 500, 640 380 C 810 260, 950 330, 1130 180"
        stroke="#22D3EE"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="1200"
        className="animate-route-dash"
        opacity="0.85"
      />
      <path
        d="M 90 560 C 350 620, 560 540, 760 460 C 900 405, 1020 300, 1130 180"
        stroke="#A78BFA"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="1200"
        className="animate-route-dash"
        style={{ animationDelay: '0.8s' }}
        opacity="0.55"
      />
    </svg>
  )
}

export default function Hero() {
  const root = useRef<HTMLElement>(null)
  const bgRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const nowRef = useRef<HTMLSpanElement>(null)
  const laterRef = useRef<HTMLSpanElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) {
        if (nowRef.current) nowRef.current.textContent = '35'
        if (laterRef.current) laterRef.current.textContent = '28'
        return
      }

      const splits: SplitText[] = []
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

      // 1. Rozet
      tl.from('[data-hero="badge"]', { opacity: 0, scale: 0.9, duration: 0.3 }, 0.1)

      // 2. H1 — kelime-level (char split kelime ortasından satır kırıyordu)
      const h1Split = new SplitText('[data-hero="h1"]', { type: 'words' })
      splits.push(h1Split)
      fixGradientSplitWords(h1Split)
      tl.from(h1Split.words, { y: 24, opacity: 0, stagger: 0.045, duration: 0.6 }, 0.2)

      // 3. Alt başlık — word-level
      const subSplit = new SplitText('[data-hero="sub"]', { type: 'words' })
      splits.push(subSplit)
      tl.from(subSplit.words, { y: 12, opacity: 0, stagger: 0.03, duration: 0.5 }, 0.6)

      // 4. Karşılaştırma kartı + kazan rozeti
      tl.from('[data-hero="card"]', { y: 40, opacity: 0, duration: 0.8 }, 0.9)
      tl.from('[data-hero="win-badge"]', { scale: 0, duration: 0.4, ease: 'back.out(1.7)' }, 1.3)

      // 5. Count-up süreler
      const now = { v: 0 }
      const later = { v: 0 }
      tl.to(
        now,
        {
          v: 35,
          duration: 0.9,
          ease: 'power1.out',
          onUpdate: () => {
            if (nowRef.current) nowRef.current.textContent = String(Math.round(now.v))
          },
        },
        1.0,
      )
      tl.to(
        later,
        {
          v: 28,
          duration: 0.9,
          ease: 'power1.out',
          onUpdate: () => {
            if (laterRef.current) laterRef.current.textContent = String(Math.round(later.v))
          },
        },
        1.0,
      )

      // 6. CTA
      tl.from('[data-hero="cta"]', { y: 20, opacity: 0, duration: 0.5 }, 1.2)

      // Scroll: harita parallax + overlay koyulaşma
      gsap.to(bgRef.current, {
        y: 60,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      })
      gsap.to(overlayRef.current, {
        opacity: 0.92,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
      })

      return () => splits.forEach((s) => s.revert())
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="relative -mt-16 overflow-hidden">
      {/* Arka plan: harita posteri (WebGL fallback) + rota çizgisi + overlay'ler */}
      <div ref={bgRef} className="absolute inset-0 -bottom-20">
        <img
          src="/hero-map-poster.png"
          alt=""
          className="h-full w-full object-cover"
          loading="eager"
        />
        <HeroRouteLine />
      </div>
      <div
        ref={overlayRef}
        className="absolute inset-0 bg-gradient-to-b from-ink-950/60 via-ink-950/55 to-ink-950"
      />
      <div className="noise-overlay pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-7xl flex-col justify-center px-6 pb-24 pt-32">
        {/* Overline rozeti */}
        <div data-hero="badge" className="w-fit">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan/40 bg-cyan/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald animate-pulse-ring" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald" />
            </span>
            Akıllı Çıkış Zamanı Önerisi
          </span>
        </div>

        {/* H1 */}
        <h1
          data-hero="h1"
          className="mt-6 max-w-3xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-paper md:text-6xl"
        >
          Yola <span className="text-gradient">ne zaman</span> çıkacağını trafik değil,{' '}
          <span className="text-gradient">sen</span> belirle.
        </h1>

        {/* Alt başlık */}
        <p data-hero="sub" className="mt-6 max-w-xl text-lg leading-relaxed text-mist">
          İki nokta gir, alternatif rotaları WebGL haritada gör. Zaman serisi modelimiz gelecekteki
          trafiği tahmin eder; 30 dakika beklemek sana 7 dakika kazandırıyorsa, biz söyleriz.
        </p>

        {/* Canlı karşılaştırma kartı */}
        <div
          data-hero="card"
          aria-live="polite"
          className="mt-10 w-full max-w-xl rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900/80 p-5 backdrop-blur"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">
                Şimdi çıkarsan
              </p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold tabular text-paper">
                  <span ref={nowRef}>0</span> dk
                </span>
                <span className="rounded-full bg-amber/15 px-2.5 py-0.5 text-xs font-semibold text-amber">
                  yoğun trafik
                </span>
              </p>
            </div>
            <MoveRight className="h-6 w-6 shrink-0 text-faint" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">
                30 dk sonra
              </p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold tabular text-cyan">
                  <span ref={laterRef}>0</span> dk
                </span>
                <span
                  data-hero="win-badge"
                  className="rounded-full bg-emerald/15 px-2.5 py-0.5 text-xs font-semibold text-emerald shadow-[0_0_18px_-4px_rgba(52,211,153,0.5)]"
                >
                  7 dk kazan
                </span>
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-ink-700/60 pt-3">
            <Sparkline />
          </div>
        </div>

        {/* CTA grubu */}
        <div data-hero="cta" className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            to="/planla"
            className="bg-cta bg-cta-hover inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold text-ink-950 shadow-glow transition active:scale-[0.97]"
          >
            Hemen Rota Planla
            <ArrowRight className="h-5 w-5" />
          </Link>
          <a
            href="#neden"
            className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800/70 px-6 py-3.5 font-medium text-mist transition hover:border-cyan/50 hover:text-paper"
          >
            Nasıl çalışır?
          </a>
        </div>
      </div>

      {/* koordinat chip'i */}
      <div className="absolute bottom-8 right-6 hidden rounded-full border border-ink-700/60 bg-ink-950/60 px-4 py-1.5 font-mono text-xs text-faint backdrop-blur md:block">
        41.03°N 28.97°E · canlı trafik
      </div>

      {/* aşağı ok */}
      <a
        href="#neden"
        aria-label="Aşağı kaydır"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 text-faint transition-colors hover:text-cyan"
      >
        <ChevronDown className="h-6 w-6 animate-bounce-soft" />
      </a>
    </section>
  )
}
