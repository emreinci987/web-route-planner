import { useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Copy, Check, FileJson } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

const PARAMS: { name: string; value: string; desc: string }[] = [
  { name: 'origin / destination', value: 'latLng', desc: 'Başlangıç ve varış koordinatları — Places Autocomplete çözer.' },
  { name: 'travelMode', value: 'DRIVE', desc: 'Araç modu; trafik-dahil süre hesabı bu modda aktif.' },
  { name: 'departureTime', value: 'RFC 3339', desc: 'Takvim günü + saat. Haftanın günü ve mevsim, Google’ın geçmiş trafik modeline girer.' },
  { name: 'routingPreference', value: 'TRAFFIC_AWARE_OPTIMAL', desc: 'Süreyi canlı + geçmiş trafik verisiyle optimize eder.' },
  { name: 'trafficModel', value: 'BEST_GUESS', desc: 'DRIVE için dengeli tahmin; PESSIMISTIC / OPTIMISTIC de mümkün.' },
  { name: 'computeAlternativeRoutes', value: 'true', desc: 'Aynı istekte 2. ve 3. rota alternatiflerini döndürür.' },
  { name: 'routeModifiers', value: 'avoidTolls / avoidHighways', desc: 'Ücretli yol ve otoyol kaçınma tercihleri.' },
]

type Token = { t: string; c?: 'kw' | 'str' | 'num' | 'com' }
const TOKEN_CLASS: Record<string, string> = {
  kw: 'text-violet',
  str: 'text-cyan',
  num: 'text-amber',
  com: 'text-faint italic',
}

/** computeRoutes isteği örneği — satır satır tokenize edilmiş JSON vitrini */
const CODE_LINES: Token[][] = [
  [{ t: '// POST https://routes.googleapis.com/directions/v2:computeRoutes', c: 'com' }],
  [{ t: '// X-Goog-FieldMask: routes.duration,routes.distanceMeters,routes.polyline', c: 'com' }],
  [{ t: '{' }],
  [{ t: '  ' }, { t: '"origin"', c: 'kw' }, { t: ': { ' }, { t: '"location"', c: 'kw' }, { t: ': { ' }, { t: '"latLng"', c: 'kw' }, { t: ': { ' }, { t: '"latitude"', c: 'kw' }, { t: ': ' }, { t: '41.0082', c: 'num' }, { t: ', ' }, { t: '"longitude"', c: 'kw' }, { t: ': ' }, { t: '28.9784', c: 'num' }, { t: ' } } },' }],
  [{ t: '  ' }, { t: '"destination"', c: 'kw' }, { t: ': { ' }, { t: '"location"', c: 'kw' }, { t: ': { ' }, { t: '"latLng"', c: 'kw' }, { t: ': { ' }, { t: '"latitude"', c: 'kw' }, { t: ': ' }, { t: '41.1123', c: 'num' }, { t: ', ' }, { t: '"longitude"', c: 'kw' }, { t: ': ' }, { t: '29.0212', c: 'num' }, { t: ' } } },' }],
  [{ t: '  ' }, { t: '"travelMode"', c: 'kw' }, { t: ': ' }, { t: '"DRIVE"', c: 'str' }, { t: ',' }],
  [{ t: '  ' }, { t: '"routingPreference"', c: 'kw' }, { t: ': ' }, { t: '"TRAFFIC_AWARE_OPTIMAL"', c: 'str' }, { t: ',' }],
  [{ t: '  ' }, { t: '"trafficModel"', c: 'kw' }, { t: ': ' }, { t: '"BEST_GUESS"', c: 'str' }, { t: ',' }],
  [{ t: '  ' }, { t: '"departureTime"', c: 'kw' }, { t: ': ' }, { t: '"2025-06-15T17:30:00+03:00"', c: 'str' }, { t: ',' }],
  [{ t: '  ' }, { t: '"computeAlternativeRoutes"', c: 'kw' }, { t: ': ' }, { t: 'true', c: 'num' }, { t: ',' }],
  [{ t: '  ' }, { t: '"routeModifiers"', c: 'kw' }, { t: ': { ' }, { t: '"avoidTolls"', c: 'kw' }, { t: ': ' }, { t: 'false', c: 'num' }, { t: ', ' }, { t: '"avoidHighways"', c: 'kw' }, { t: ': ' }, { t: 'false', c: 'num' }, { t: ' },' }],
  [{ t: '  ' }, { t: '"languageCode"', c: 'kw' }, { t: ': ' }, { t: '"tr-TR"', c: 'str' }, { t: ',' }],
  [{ t: '  ' }, { t: '"units"', c: 'kw' }, { t: ': ' }, { t: '"METRIC"', c: 'str' }],
  [{ t: '}' }],
]

const CODE_TEXT = CODE_LINES.map((l) => l.map((t) => t.t).join('')).join('\n')

/**
 * Section 4 — Katman 2: Routes API
 * Sol: metin + parametre tablosu; sağ: satır satır reveal olan kod vitrini.
 */
export default function RoutesApiLayer() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const [copied, setCopied] = useState(false)

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []

      const h3Split = new SplitText('[data-routes="h3"]', { type: 'words' })
      splits.push(h3Split)
      gsap.from(h3Split.words, {
        y: 20,
        opacity: 0,
        stagger: 0.05,
        duration: 0.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })

      // tablo satırları stagger fade
      gsap.from('[data-routes="row"]', {
        opacity: 0,
        y: 10,
        stagger: 0.06,
        duration: 0.4,
        ease: 'expo.out',
        scrollTrigger: { trigger: '[data-routes="table"]', start: 'top 80%', once: true },
      })

      // kod satırları: scroll scrub ile yukarıdan aşağı reveal
      gsap.fromTo(
        '[data-code-line]',
        { opacity: 0.15 },
        {
          opacity: 1,
          stagger: 0.06,
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-routes="code"]',
            start: 'top 85%',
            end: 'bottom 55%',
            scrub: 0.4,
          },
        },
      )

      return () => {
        splits.forEach((s) => s.revert())
        gsap.set('[data-routes], [data-code-line]', { clearProps: 'all' })
      }
    },
    { scope: root, dependencies: [reduced] },
  )

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(CODE_TEXT)
    } catch {
      // clipboard API yoksa (eski tarayıcı / insecure context) sessizce geç
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section ref={root} id="routes-api" className="scroll-mt-16 border-t border-ink-700/50 bg-ink-900/30">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:py-24 lg:grid-cols-2 lg:gap-14">
        {/* sol: metin + parametre tablosu */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
            Katman 02 — Rota Hesabı
          </p>
          <h3
            data-routes="h3"
            className="mt-3 text-balance font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-4xl"
          >
            Tek istek, <span className="text-gradient">çok senaryo</span>.
          </h3>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-mist">
            Google Routes API'nin{' '}
            <code className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-sm text-cyan">
              computeRoutes
            </code>{' '}
            metodu;{' '}
            <code className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-sm text-cyan">
              departureTime
            </code>{' '}
            parametresiyle seçilen takvim günü ve saatteki trafik-dahil süreler döndürür. Haftanın
            günü ve mevsim ayrı bir endpoint değil — Google geçmiş modelini bu datetime’dan okur.
          </p>

          <div data-routes="table" className="mt-7 overflow-hidden rounded-2xl border border-ink-700 bg-ink-900">
            <Table>
              <TableHeader>
                <TableRow className="border-ink-700 hover:bg-transparent">
                  <TableHead className="text-faint">Parametre</TableHead>
                  <TableHead className="text-faint">Değer</TableHead>
                  <TableHead className="hidden text-faint md:table-cell">Ne işe yarar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PARAMS.map((p) => (
                  <TableRow key={p.name} data-routes="row" className="border-ink-700 hover:bg-ink-800/50">
                    <TableCell className="font-mono text-[13px] font-medium text-cyan">{p.name}</TableCell>
                    <TableCell className="font-mono text-[13px] text-violet">{p.value}</TableCell>
                    <TableCell className="hidden text-sm text-mist md:table-cell">{p.desc}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* sağ: kod vitrini */}
        <div
          data-routes="code"
          className="overflow-hidden rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900"
        >
          <div className="flex items-center justify-between border-b border-ink-700 px-4 py-2.5">
            <span className="flex items-center gap-2 font-mono text-xs text-faint">
              <FileJson className="h-3.5 w-3.5 text-cyan" />
              computeRoutes.request.json
            </span>
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-800 px-2.5 py-1 text-xs font-medium text-mist transition hover:border-cyan/50 hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              aria-label="Kod örneğini panoya kopyala"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald" /> : <Copy className="h-3.5 w-3.5" />}
              <span aria-live="polite">{copied ? 'Kopyalandı' : 'Kopyala'}</span>
            </button>
          </div>
          <pre
            aria-label="Google Routes API computeRoutes istek gövdesi örneği"
            className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-mist"
          >
            <code>
              {CODE_LINES.map((line, i) => (
                <div key={i} data-code-line className="flex">
                  <span className="w-8 shrink-0 select-none pr-4 text-right text-faint/60" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre">
                    {line.map((tok, j) => (
                      <span key={j} className={tok.c ? TOKEN_CLASS[tok.c] : undefined}>
                        {tok.t}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </section>
  )
}
