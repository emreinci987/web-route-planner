import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { MapPin, Route, ChartLine, Map } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

const STEPS = [
  {
    icon: MapPin,
    title: 'Places Autocomplete',
    desc: 'Girdiğin noktaları koordinata çevirir.',
  },
  {
    icon: Route,
    title: 'Routes API (Compute Routes)',
    desc: 'departureTime senaryoları + trafikli süreler.',
  },
  {
    icon: ChartLine,
    title: 'Zaman Serisi Modeli',
    desc: 'Geçmiş örüntü + canlı veri → 2 saatlik tahmin eğrisi.',
  },
  {
    icon: Map,
    title: 'WebGL Vektör Harita',
    desc: 'Sonucu 60fps akıcılığında çizer.',
  },
]

/**
 * Section 2 — Mimari Genel Bakış
 * model-diagram.svg + scroll'a bağlı enerji akışı süpürmesi + 4 adımlık akış özeti.
 */
export default function ArchitectureOverview() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []

      const h2Split = new SplitText('[data-arch="h2"]', { type: 'words' })
      splits.push(h2Split)
      gsap.from(h2Split.words, {
        y: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 78%', once: true },
      })

      // diyagram üzerinde soldan sağa enerji süpürmesi (scrub)
      gsap.fromTo(
        '[data-arch="sweep"]',
        { xPercent: -110 },
        {
          xPercent: 210,
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-arch="diagram"]',
            start: 'top 85%',
            end: 'bottom 30%',
            scrub: 0.6,
          },
        },
      )
      gsap.fromTo(
        '[data-arch="pulse-line"]',
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          transformOrigin: 'left center',
          scrollTrigger: {
            trigger: '[data-arch="diagram"]',
            start: 'top 85%',
            end: 'bottom 30%',
            scrub: 0.6,
          },
        },
      )

      // akış kartları
      gsap.from('[data-arch="step"]', {
        y: 40,
        opacity: 0,
        stagger: 0.1,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: '[data-arch="steps"]', start: 'top 75%', once: true },
      })

      return () => {
        splits.forEach((s) => s.revert())
        gsap.set('[data-arch]', { clearProps: 'all' })
      }
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="mx-auto max-w-6xl px-6 py-16 md:py-24">
      <div className="text-center">
        <h2
          data-arch="h2"
          className="text-balance font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]"
        >
          Uçtan uca <span className="text-gradient">bir tahmin akışı</span>
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-mist md:text-lg">
          Sen iki nokta girersin. Gerisini 200 milisaniyelik bir orkestrasyon halleder.
        </p>
      </div>

      {/* mimari diyagram */}
      <div
        data-arch="diagram"
        className="relative mt-10 overflow-hidden rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-4 md:p-8"
      >
        <img
          src="/model-diagram.svg"
          alt="Zaman serisi tahmin mimarisi diyagramı: geçmiş trafik verisi kutuları model bloğuna, model bloğu tahmin eğrisine bağlanır"
          className="w-full rounded-xl"
          loading="lazy"
        />
        {/* enerji akışı overlay'i */}
        {!reduced && (
          <>
            <div
              data-arch="pulse-line"
              aria-hidden="true"
              className="pointer-events-none absolute left-4 right-4 top-1/2 h-px bg-gradient-to-r from-transparent via-cyan/70 to-transparent md:left-8 md:right-8"
            />
            <div
              data-arch="sweep"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-4 left-0 w-1/3 bg-gradient-to-r from-transparent via-cyan/10 to-transparent md:inset-y-8"
            />
          </>
        )}
      </div>

      {/* 4 adımlık akış özeti */}
      <ol data-arch="steps" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            data-arch="step"
            className="relative rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-cyan">
                <s.icon className="h-5 w-5" />
              </div>
              <span className="font-mono text-sm font-semibold text-faint">0{i + 1}</span>
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-paper">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-mist">{s.desc}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
