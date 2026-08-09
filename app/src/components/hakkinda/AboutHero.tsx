import { useRef } from 'react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { fixGradientSplitWords } from '@/lib/splitTextGradient'

gsap.registerPlugin(SplitText, useGSAP)

/**
 * Section 1 — Hero (70vh)
 * Full-width city-illustration.png + ink-950/65 overlay + noise.
 * H1: iki satır da word-level SplitText (char split kelime ortasından satır kırıyordu).
 * Arka plan: yavaş Ken Burns (scale 1→1.08 + y -20px, 12s, linear, bir kez).
 */
export default function AboutHero() {
  const root = useRef<HTMLElement>(null)
  const bgRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      // Ken Burns — bir kez, lineer
      if (bgRef.current) {
        gsap.to(bgRef.current, { scale: 1.08, y: -20, duration: 12, ease: 'none' })
      }

      const splits: SplitText[] = []
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

      tl.from('[data-hero="overline"]', { opacity: 0, y: 12, duration: 0.5 }, 0.1)

      const line1 = new SplitText('[data-hero="h1-line1"]', { type: 'words' })
      splits.push(line1)
      tl.from(line1.words, { y: 26, opacity: 0, stagger: 0.05, duration: 0.7 }, 0.2)

      const line2 = new SplitText('[data-hero="h1-line2"]', { type: 'words' })
      splits.push(line2)
      fixGradientSplitWords(line2)
      tl.from(line2.words, { y: 14, opacity: 0, stagger: 0.06, duration: 0.6 }, 0.75)

      tl.from('[data-hero="sub"]', { opacity: 0, y: 16, duration: 0.7 }, 1.05)

      return () => splits.forEach((s) => s.revert())
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="relative -mt-16 overflow-hidden">
      {/* Arka plan görseli (Ken Burns hedefi) */}
      <div ref={bgRef} className="absolute inset-0 will-change-transform" aria-hidden="true">
        <img
          src="/city-illustration.png"
          alt=""
          className="h-full w-full object-cover"
          loading="eager"
        />
      </div>
      <div className="absolute inset-0 bg-ink-950/65" aria-hidden="true" />
      <div
        className="noise-overlay pointer-events-none absolute inset-0 opacity-[0.05]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-[70dvh] max-w-7xl flex-col justify-center px-6 pb-16 pt-28">
        <p
          data-hero="overline"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan"
        >
          Hikâyemiz
        </p>
        <h1 className="mt-4 text-balance font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-paper sm:text-6xl">
          <span data-hero="h1-line1" className="block">
            Trafikte kaybedilen
          </span>
          <span data-hero="h1-line2" className="block">
            zamanı <span className="text-gradient">geri alıyoruz.</span>
          </span>
        </h1>
        <p data-hero="sub" className="mt-6 max-w-2xl text-base leading-[1.65] text-mist sm:text-lg">
          HTG, bir akşam köprü trafiğinde geçen 52 dakikanın ardından doğdu. Sorumuz basitti:
          &ldquo;Yarım saat bekleseydim ne olurdu?&rdquo; Cevap: 19 dakika. O günden beri bu soruyu
          herkes için cevaplıyoruz.
        </p>
      </div>
    </section>
  )
}
