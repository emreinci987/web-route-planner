import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

/** Dekoratif dev kesikli rota eğrisi (violet, düşük opaklık) */
function RouteCurve() {
  return (
    <svg
      viewBox="0 0 1200 500"
      className="pointer-events-none absolute inset-0 h-full w-full text-violet"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M -40 420 C 220 460, 340 260, 560 300 C 780 340, 860 140, 1060 160 C 1140 168, 1200 120, 1260 100"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="3"
        strokeDasharray="14 12"
        strokeLinecap="round"
      />
      <circle cx="120" cy="437" r="5" fill="currentColor" fillOpacity="0.2" />
      <circle cx="1085" cy="157" r="5" fill="currentColor" fillOpacity="0.2" />
    </svg>
  )
}

/**
 * Section 5 — Manifesto Alıntısı (50vh)
 * Alıntı word-level opacity 0.15→1 scrub (okuma temposu); imza son adımda fade in.
 * Reduced-motion'da metin tam görünür statik.
 */
export default function Manifesto() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      const split = new SplitText('[data-manifesto="quote-text"]', { type: 'words' })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: 'top 80%',
          end: 'center 45%',
          scrub: true,
        },
      })
      tl.fromTo(
        split.words,
        { opacity: 0.15 },
        { opacity: 1, stagger: 0.08, ease: 'none', duration: 1 },
      )
      tl.from('[data-manifesto="sig"]', { opacity: 0, y: 10, duration: 0.6, ease: 'none' }, '>-0.2')

      return () => split.revert()
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section
      ref={root}
      className="relative overflow-hidden py-20 md:flex md:min-h-[50vh] md:flex-col md:justify-center md:py-24"
    >
      <RouteCurve />
      <figure className="relative mx-auto max-w-4xl px-6 text-center">
        <blockquote className="text-balance font-display text-3xl font-semibold leading-[1.2] tracking-[-0.02em] text-paper sm:text-5xl">
          <span data-manifesto="quote-text">
            &ldquo;En iyi rota, doğru zamanda çıkılan rotadır.&rdquo;
          </span>
        </blockquote>
        <figcaption data-manifesto="sig" className="mt-8 text-sm font-medium text-faint">
          — HTG Ekibi
        </figcaption>
      </figure>
    </section>
  )
}
