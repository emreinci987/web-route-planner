import { useRef } from 'react'
import { Link } from 'react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowRight, HelpCircle } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

/**
 * Section 6 — İletişim CTA (40vh)
 * Standart giriş animasyonu + global buton hover mikro-etkileşimleri.
 */
export default function ContactCta() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('[data-cta="panel"]', {
        y: 32,
        opacity: 0,
        duration: 0.8,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div
          data-cta="panel"
          className="bg-map-grid relative overflow-hidden rounded-3xl border border-ink-700 border-t-white/5 bg-ink-900 px-6 py-14 text-center sm:px-12 md:py-16"
        >
          {/* gradyan yansıma */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(900px 320px at 50% -10%, rgba(34,211,238,.14), transparent 60%), radial-gradient(700px 280px at 85% 110%, rgba(167,139,250,.10), transparent 60%)',
            }}
          />

          <div className="relative">
            <h2 className="text-balance font-display text-2xl font-semibold leading-[1.25] tracking-[-0.01em] text-paper sm:text-4xl">
              Birlikte çalışalım
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-[1.65] text-mist">
              Filo çözümü, API erişimi veya geri bildirim için:{' '}
              <a
                href="mailto:merhaba@htg.app"
                className="tabular whitespace-nowrap font-mono font-semibold text-cyan underline decoration-cyan/40 underline-offset-4 transition-colors hover:decoration-cyan"
              >
                merhaba@htg.app
              </a>
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/planla"
                className="bg-cta bg-cta-hover inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold text-ink-950 transition active:scale-[0.97]"
              >
                Rota Planla
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/sss"
                className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800 px-7 py-3.5 font-semibold text-paper transition hover:border-cyan/40 hover:text-cyan active:scale-[0.97]"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                SSS &amp; API Rehberi
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
