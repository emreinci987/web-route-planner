import { useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Copy, Check, TriangleAlert, Map, Route, MapPin, Milestone, TerminalSquare } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { cn } from '@/lib/utils'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

const APIS = [
  {
    icon: Map,
    name: 'Maps JavaScript API',
    status: 'Zorunlu' as const,
    why: 'WebGL vektör haritanın temeli. Map ID ile koyu stil ve 45° tilt kullanılır.',
    note: 'Not: Cloud Console → Haritalar → Map ID oluşturmayı unutma.',
    quota: 'Dinamik harita ~7$/1K yükleme · aylık 200$ kredi ile başlar',
  },
  {
    icon: Route,
    name: 'Routes API',
    status: 'Zorunlu' as const,
    why: 'computeRoutes ile alternatif rotalar + departureTime senaryoları; trafik-dahil süre hesabının kaynağı.',
    note: null,
    quota: 'Compute Routes ~5–10$/1K istek (SKU’ya göre)',
  },
  {
    icon: MapPin,
    name: 'Places API (New)',
    status: 'Zorunlu' as const,
    why: 'Lokasyon inputlarındaki autocomplete ve yer detayları (koordinat çözümü).',
    note: null,
    quota: 'Autocomplete ~2.8$/1K oturum · session token ile optimize',
  },
  {
    icon: Milestone,
    name: 'Roads API',
    status: 'Önerilir' as const,
    why: 'Rota çizgilerini yola snap’lemek (snap-to-roads) ve hassas mesafe düzeltmesi için.',
    note: null,
    quota: 'Snap-to-roads ~10$/1K istek',
  },
]

const STEPS: { title: string; desc: string; code?: boolean }[] = [
  { title: 'Google Cloud projesi aç', desc: 'console.cloud.google.com → yeni proje.' },
  { title: 'Faturalandırmayı bağla', desc: 'Kredi kartı gerekir; her ay 200$ ücretsiz kota hediye edilir.' },
  { title: 'API’leri etkinleştir', desc: '"API’ler ve Hizmetler → Kitaplık" üzerinden yukarıdaki 4 API.' },
  {
    title: 'API anahtarı oluştur',
    desc: 'Kimlik Bilgileri → "Anahtar oluştur"; kısıtla: HTTP referrer (alan adın) + sadece bu 4 API.',
  },
  { title: 'Map ID oluştur', desc: 'Harita Yönetimi → yeni stil → koyu tema JSON’ını yapıştır.' },
  { title: '.env dosyasına ekle', desc: 'VITE_GOOGLE_MAPS_KEY ve VITE_GOOGLE_MAP_ID değerlerini tanımla.', code: true },
]

const ENV_SNIPPET = 'VITE_GOOGLE_MAPS_KEY=AIza...senin-anahtarin\nVITE_GOOGLE_MAP_ID=yolzeka-dark-map-id'

/** .env snippet'i + kopyala butonu */
function EnvSnippet() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ENV_SNIPPET)
    } catch {
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-ink-700 bg-ink-950">
      <div className="flex items-center justify-between border-b border-ink-700 px-3 py-1.5">
        <span className="flex items-center gap-1.5 font-mono text-[11px] text-faint">
          <TerminalSquare className="h-3 w-3 text-cyan" />
          .env
        </span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded-md border border-ink-700 bg-ink-800 px-2 py-0.5 text-[11px] font-medium text-mist transition hover:border-cyan/50 hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
          aria-label=".env örneğini panoya kopyala"
        >
          {copied ? <Check className="h-3 w-3 text-emerald" /> : <Copy className="h-3 w-3" />}
          <span aria-live="polite">{copied ? 'Kopyalandı' : 'Kopyala'}</span>
        </button>
      </div>
      <pre aria-label=".env dosyası örneği" className="overflow-x-auto p-3 font-mono text-xs leading-6">
        <code>
          <span className="text-violet">VITE_GOOGLE_MAPS_KEY</span>
          <span className="text-mist">=</span>
          <span className="text-cyan">AIza...senin-anahtarin</span>
          {'\n'}
          <span className="text-violet">VITE_GOOGLE_MAP_ID</span>
          <span className="text-mist">=</span>
          <span className="text-cyan">yolzeka-dark-map-id</span>
        </code>
      </pre>
    </div>
  )
}

/**
 * Section 2 — Gerekli API'ler: 4 API kartı + 6 adımlık kurulum timeline'ı + güvenlik uyarısı.
 */
export default function ApiGuide() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []

      const h2Split = new SplitText('[data-api="h2"]', { type: 'words' })
      splits.push(h2Split)
      gsap.from(h2Split.words, {
        y: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 78%', once: true },
      })

      // API kartları stagger
      gsap.from('[data-api="card"]', {
        y: 36,
        opacity: 0,
        stagger: 0.12,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: '[data-api="cards"]', start: 'top 75%', once: true },
      })

      // timeline: sol çizgi scaleY scrub + adımlar sırayla
      gsap.fromTo(
        '[data-api="line"]',
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          transformOrigin: 'top center',
          scrollTrigger: {
            trigger: '[data-api="timeline"]',
            start: 'top 75%',
            end: 'bottom 55%',
            scrub: 0.5,
          },
        },
      )
      gsap.from('[data-api="step"]', {
        x: -20,
        opacity: 0,
        stagger: 0.12,
        duration: 0.5,
        ease: 'expo.out',
        scrollTrigger: { trigger: '[data-api="timeline"]', start: 'top 72%', once: true },
      })

      return () => splits.forEach((s) => s.revert())
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="border-t border-ink-700/50 bg-ink-900/30">
      <div className="mx-auto max-w-4xl px-6 py-16 md:py-24">
        <h2
          data-api="h2"
          className="font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]"
        >
          Google Maps Platform: <span className="text-gradient">hangi API'yi, neden</span>{' '}
          alıyorsun?
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-mist">
          YolZeka için Google Cloud Console'da bir proje açıp aşağıdaki 4 API'yi etkinleştirmen
          yeterli.
        </p>

        {/* API kartları */}
        <div data-api="cards" className="mt-10 space-y-4">
          {APIS.map((api, i) => (
            <article
              key={api.name}
              data-api="card"
              className="rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan/50 font-mono text-sm font-semibold text-cyan">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="flex items-center gap-2.5 font-display text-xl font-semibold text-paper">
                      <api.icon className="h-5 w-5 text-cyan" aria-hidden="true" />
                      {api.name}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-mist">{api.why}</p>
                  </div>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1 text-xs font-semibold',
                    api.status === 'Zorunlu'
                      ? 'border-cyan/50 bg-cyan/10 text-cyan'
                      : 'border-violet/50 bg-violet/10 text-violet',
                  )}
                >
                  {api.status}
                </span>
              </div>
              <div className="mt-4 space-y-1 border-t border-ink-700/60 pt-3">
                <p className="font-mono text-[13px] text-faint">{api.quota}</p>
                {api.note && <p className="font-mono text-[13px] text-faint">{api.note}</p>}
              </div>
            </article>
          ))}
        </div>

        {/* kurulum timeline */}
        <h3 className="mt-14 font-display text-2xl font-semibold tracking-[-0.01em] text-paper">
          Kurulum: 6 adımda anahtar sende
        </h3>
        <div data-api="timeline" className="relative mt-7">
          <div
            data-api="line"
            aria-hidden="true"
            className="absolute bottom-5 left-[17px] top-5 w-px bg-gradient-to-b from-cyan via-violet to-emerald"
          />
          <ol className="space-y-7">
            {STEPS.map((s, i) => (
              <li key={s.title} data-api="step" className="relative flex gap-5 pl-0">
                <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan/40 bg-ink-900 font-mono text-sm font-semibold text-cyan">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 pt-1">
                  <h4 className="font-display text-base font-semibold text-paper">{s.title}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-mist">{s.desc}</p>
                  {s.code && <EnvSnippet />}
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* güvenlik uyarısı */}
        <div
          role="alert"
          className="mt-10 flex items-start gap-3 rounded-2xl border border-amber/40 bg-amber/10 p-5"
        >
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-amber">
            <strong className="font-semibold">Güvenlik:</strong> Anahtarını asla kısıtlamadan
            yayınlama. Kotanı tüketen kötü niyetli istekler faturaya yansır.
          </p>
        </div>
      </div>
    </section>
  )
}
