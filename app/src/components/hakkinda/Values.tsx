import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Clock, TrendingUp, Layers } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const VALUES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Clock,
    title: 'Zaman, paradan değerlidir.',
    body: "Her öneri 'kaç dakika kazandırır' sorusuyla başlar. Arayüzde her şey bu cevabın etrafında döner.",
  },
  {
    icon: TrendingUp,
    title: 'Tahmin şeffaf olur.',
    body: 'Güven yüzdesini göstermeyen tahmin, tahmin değildir. Modelin ne bildiğini ve ne bilmediğini söyleriz.',
  },
  {
    icon: Layers,
    title: 'Harita hissettirmelidir.',
    body: 'WebGL ile harita sadece araç değil, deneyim: akıcı, derinlikli, tepkisel.',
  },
]

/**
 * Section 2 — Değerler (80vh)
 * 3'lü kart grid'i; stagger y 44→0 + opacity (trigger 80%, 800ms),
 * ikonlar scale 0.6→1 back.out, karttan 100ms sonra.
 */
export default function Values() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      gsap.from('[data-value="card"]', {
        y: 44,
        opacity: 0,
        stagger: 0.15,
        duration: 0.8,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
      gsap.from('[data-value="icon"]', {
        scale: 0.6,
        opacity: 0,
        stagger: 0.15,
        delay: 0.1,
        duration: 0.6,
        ease: 'back.out(1.7)',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="py-16 md:flex md:min-h-[80vh] md:flex-col md:justify-center md:py-24">
      <div className="mx-auto w-full max-w-7xl px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">Değerlerimiz</p>
        <h2 className="mt-3 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper sm:text-[44px]">
          Neye <span className="text-gradient">inanırız</span>
        </h2>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {VALUES.map(({ icon: Icon, title, body }) => (
            <article
              key={title}
              data-value="card"
              className="group rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-7 transition-transform duration-300 hover:-translate-y-1"
            >
              <div
                data-value="icon"
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-800 text-cyan transition-shadow duration-300 group-hover:shadow-glow"
              >
                <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h3 className="mt-5 font-display text-2xl font-semibold leading-[1.25] tracking-[-0.01em] text-paper">
                {title}
              </h3>
              <p className="mt-3 text-base leading-[1.65] text-mist">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
