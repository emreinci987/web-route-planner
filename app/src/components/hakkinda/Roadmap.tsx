import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { cn } from '@/lib/utils'

gsap.registerPlugin(ScrollTrigger, useGSAP)

type Tone = 'live' | 'dev' | 'planned'

const ITEMS: { quarter: string; status: string; tone: Tone; title: string; body: string }[] = [
  {
    quarter: 'Q1',
    status: 'Yayında',
    tone: 'live',
    title: 'Rota planlama + çıkış zamanı önerisi',
    body: 'Routes API entegrasyonu, WebGL harita, 2 saatlik tahmin eğrisi.',
  },
  {
    quarter: 'Q2',
    status: 'Geliştiriliyor',
    tone: 'dev',
    title: 'Bildirimli çıkış asistanı',
    body: '“Evden 18:30’da çık” hatırlatıcısı (PWA push) ve favori güzergâhlar.',
  },
  {
    quarter: 'Q3',
    status: 'Planlandı',
    tone: 'planned',
    title: 'Çok modlu tahmin',
    body: 'Toplu taşıma + mikro-mobilite için aktarma-zamanı optimizasyonu.',
  },
  {
    quarter: 'Q4',
    status: 'Planlandı',
    tone: 'planned',
    title: "Filo API'si",
    body: 'Lojistik ekipleri için çoklu araç çıkış-zamanı planlama.',
  },
]

const BADGE_STYLES: Record<Tone, string> = {
  live: 'border-emerald/30 bg-emerald/10 text-emerald',
  dev: 'border-cyan/30 bg-cyan/10 text-cyan',
  planned: 'border-ink-700 bg-ink-800 text-faint',
}

function StatusBadge({ status, tone }: { status: string; tone: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
        BADGE_STYLES[tone],
      )}
    >
      {tone === 'dev' && (
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="absolute inset-0 rounded-full bg-cyan" />
          <span className="animate-pulse-ring absolute inset-0 rounded-full bg-cyan" />
        </span>
      )}
      {status}
    </span>
  )
}

/**
 * Section 3 — Yol Haritası (90vh)
 * Dikey timeline (mobil) / zigzag (desktop). Merkez çizgi scaleY scrub,
 * kartlar x ±40→0 + opacity (trigger 85%, once), node daireleri pop (back.out).
 * Semantik <ol>; durum rozetleri metin olarak da okunur.
 */
export default function Roadmap() {
  const root = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      // Merkez çizgi: scaleY 0→1 scrub (origin top)
      gsap.fromTo(
        '[data-roadmap="line-progress"]',
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          transformOrigin: 'top center',
          scrollTrigger: {
            trigger: listRef.current,
            start: 'top 75%',
            end: 'bottom 55%',
            scrub: true,
          },
        },
      )

      // Kartlar: çizgi o noktaya ulaştığında (trigger 85%, once) — sağ/sol x kayması
      gsap.utils.toArray<HTMLElement>('[data-roadmap="item"]').forEach((el) => {
        gsap.from(el, {
          x: el.dataset.side === 'left' ? -40 : 40,
          opacity: 0,
          duration: 0.8,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        })
      })

      // Node daireleri pop
      gsap.utils.toArray<HTMLElement>('[data-roadmap="node"]').forEach((el) => {
        gsap.from(el, {
          scale: 0,
          duration: 0.5,
          ease: 'back.out(2)',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        })
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">Sırada ne var</p>
        <h2 className="mt-3 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper sm:text-[44px]">
          Yol <span className="text-gradient">haritası</span>
        </h2>

        <div className="relative mt-14">
          {/* Merkez çizgi: ink-700 ray + akan cyan/violet ilerleme
              (GSAP inline transform yazdığı için translate yerine calc/margin konumlandırma) */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-[6px] w-0.5 bg-ink-700 md:left-[calc(50%-1px)]"
          />
          <div
            aria-hidden="true"
            data-roadmap="line-progress"
            className="absolute inset-y-0 left-[6px] w-0.5 origin-top bg-gradient-to-b from-cyan to-violet md:left-[calc(50%-1px)]"
            style={reduced ? undefined : { transform: 'scaleY(0)' }}
          />

          <ol ref={listRef} className="relative space-y-10 md:space-y-14">
            {ITEMS.map((item, i) => {
              const left = i % 2 === 0
              return (
                <li key={item.quarter} className="relative">
                  {/* Node dairesi */}
                  <span
                    data-roadmap="node"
                    aria-hidden="true"
                    className="absolute left-[7px] top-7 -ml-[7px] h-3.5 w-3.5 rounded-full border-2 border-cyan bg-ink-950 shadow-[0_0_12px_0_rgba(34,211,238,0.45)] md:left-1/2"
                  />
                  {/* Çizgiye bağlanan yatay ince bağlantı (desktop) */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute top-[33px] hidden h-px w-[4%] bg-ink-700 md:block',
                      left ? 'left-[46%]' : 'left-1/2',
                    )}
                  />

                  <article
                    data-roadmap="item"
                    data-side={left ? 'left' : 'right'}
                    className={cn(
                      'ml-8 rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-6 md:ml-0 md:w-[46%] md:p-7',
                      left ? 'md:mr-auto md:text-right' : 'md:ml-auto',
                    )}
                  >
                    <div
                      className={cn(
                        'flex flex-wrap items-center gap-3',
                        left && 'md:justify-end',
                      )}
                    >
                      <span className="font-mono text-sm font-semibold text-faint">
                        {item.quarter}
                      </span>
                      <StatusBadge status={item.status} tone={item.tone} />
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-semibold leading-[1.25] tracking-[-0.01em] text-paper">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-base leading-[1.65] text-mist">{item.body}</p>
                  </article>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
