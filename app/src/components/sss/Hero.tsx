import { useRef } from 'react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Search } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(SplitText, useGSAP)

type Props = {
  query: string
  onQueryChange: (v: string) => void
  resultCount: number
  searching: boolean
}

/**
 * Section 1 — Hero (50vh): subtle grid + cyan radial glow, arama inputu.
 * Arama accordion listesini canlı filtreler (debounce page seviyesinde).
 */
export default function Hero({ query, onQueryChange, resultCount, searching }: Props) {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

      tl.from('[data-sss="overline"]', { opacity: 0, y: 12, duration: 0.35 }, 0.05)
      const h1Split = new SplitText('[data-sss="h1"]', { type: 'words' })
      splits.push(h1Split)
      tl.from(h1Split.words, { y: 24, opacity: 0, stagger: 0.05, duration: 0.6 }, 0.15)
      tl.from('[data-sss="sub"]', { opacity: 0, y: 10, duration: 0.4 }, 0.5)
      tl.from('[data-sss="search"]', { opacity: 0, y: 16, duration: 0.5 }, 0.5)

      return () => splits.forEach((s) => s.revert())
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section
      ref={root}
      className="bg-map-grid relative flex min-h-[50dvh] flex-col items-center justify-center overflow-hidden px-6 py-16 text-center md:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(900px 420px at 50% -10%, rgba(34,211,238,.12), transparent 60%)',
        }}
      />
      <div className="noise-overlay pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />

      <div className="relative">
        <p data-sss="overline" className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
          Destek &amp; Kurulum
        </p>
        <h1
          data-sss="h1"
          className="mt-4 max-w-3xl text-balance font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-paper md:text-6xl"
        >
          Soruların mı var? <span className="text-gradient">Cevaplar burada.</span>
        </h1>
        <p data-sss="sub" className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-mist md:text-lg">
          Kurulumdan API anahtarlarına, tahmin modelinden gizliliğe — hepsi aşağıda.
        </p>

        {/* arama */}
        <div data-sss="search" className="mx-auto mt-8 max-w-xl">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              type="search"
              role="searchbox"
              aria-label="Soruda ara"
              aria-describedby="sss-search-status"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Soruda ara…"
              className="w-full rounded-2xl border border-ink-700 bg-ink-900 py-3.5 pl-12 pr-4 text-base text-paper placeholder:text-faint transition focus:border-cyan/60 focus:outline-none focus:ring-2 focus:ring-cyan/30"
            />
          </div>
          <p id="sss-search-status" aria-live="polite" className="mt-2 h-5 text-sm text-faint">
            {searching
              ? resultCount > 0
                ? `${resultCount} soru bulundu`
                : ''
              : ''}
          </p>
        </div>
      </div>
    </section>
  )
}
