import { useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { cn } from '@/lib/utils'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const STEPS = [
  {
    overline: 'Adım 01',
    title: 'İki nokta, üç alternatif',
    body: 'Google Routes API; mesafe, canlı trafik ve yol tipine göre en iyi üç rotayı döndürür.',
  },
  {
    overline: 'Adım 02',
    title: 'Zaman serisi modeli devreye girer',
    body: 'Geçmiş trafik örüntüleri + canlı veri; önümüzdeki 2 saat için her 5 dakikada bir süre tahmini.',
  },
  {
    overline: 'Adım 03',
    title: 'Çıkış zamanını söylüyoruz',
    body: 'Beklemek kazandırıyorsa, kaç dakika kazanacağını ve ne zaman çıkman gerektiğini net söyleriz.',
  },
]

/** Sağ sahne: harita mock + chart + öneri bayrağı (GSAP scrub ile çizilir) */
function Scene() {
  return (
    <svg
      viewBox="0 0 640 480"
      className="h-auto w-full rounded-2xl border border-ink-700 bg-ink-900"
      fill="none"
      role="img"
      aria-label="Rota hesaplama, trafik tahmini ve önerilen çıkış zamanı animasyonu"
    >
      {/* harita dokusu */}
      <g stroke="#94A3B8" strokeOpacity="0.07" strokeWidth="1">
        <path d="M0 80 H640 M0 160 H640 M0 240 H640 M0 320 H640 M0 400 H640" />
        <path d="M80 0 V480 M160 0 V480 M240 0 V480 M320 0 V480 M400 0 V480 M480 0 V480 M560 0 V480" />
      </g>

      {/* A / B noktaları */}
      <circle cx="90" cy="380" r="7" fill="#22D3EE" />
      <circle cx="90" cy="380" r="13" stroke="#22D3EE" strokeOpacity="0.4" strokeWidth="2" />
      <circle cx="560" cy="100" r="7" fill="#34D399" />
      <circle cx="560" cy="100" r="13" stroke="#34D399" strokeOpacity="0.4" strokeWidth="2" />

      {/* 3 rota çizgisi */}
      <path data-scene="route-1" d="M 90 380 C 200 340, 260 300, 340 240 C 420 180, 480 140, 560 100" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" />
      <path data-scene="route-2" d="M 90 380 C 180 420, 320 400, 420 320 C 500 256, 540 180, 560 100" stroke="#A78BFA" strokeWidth="3" strokeLinecap="round" />
      <path data-scene="route-3" d="M 90 380 C 140 300, 240 260, 330 280 C 430 300, 520 220, 560 100" stroke="#7C8DB5" strokeWidth="3" strokeLinecap="round" />

      {/* chart grubu */}
      <g data-scene="chart">
        <rect x="90" y="300" width="470" height="150" rx="12" fill="#111A2E" stroke="#1B2740" strokeOpacity="0" data-scene="chart-bg" />
        <g stroke="#1B2740" strokeWidth="1" data-scene="chart-axes">
          <line x1="120" y1="330" x2="120" y2="430" />
          <line x1="120" y1="430" x2="530" y2="430" />
        </g>
        <path data-scene="chart-history" d="M 120 390 C 160 394, 190 384, 230 390" stroke="#22D3EE" strokeWidth="2.5" strokeLinecap="round" />
        <path data-scene="chart-forecast" d="M 230 390 C 280 388, 310 344, 360 348 C 410 352, 460 372, 520 366" stroke="#A78BFA" strokeWidth="2.5" strokeDasharray="7 6" strokeLinecap="round" />
        <text x="120" y="448" fill="#5B6B85" fontSize="10" fontFamily="'JetBrains Mono', monospace" data-scene="chart-label-1">şimdi</text>
        <text x="492" y="448" fill="#5B6B85" fontSize="10" fontFamily="'JetBrains Mono', monospace" data-scene="chart-label-2">+2sa</text>
      </g>

      {/* öneri bayrağı */}
      <g data-scene="flag" opacity="0">
        <line x1="360" y1="318" x2="360" y2="430" stroke="#34D399" strokeWidth="2" strokeDasharray="3 5" />
        <circle cx="360" cy="348" r="5" fill="#34D399" />
        <rect x="292" y="292" width="170" height="30" rx="15" fill="#0B1220" stroke="#34D399" strokeOpacity="0.8" />
        <text x="308" y="312" fill="#34D399" fontSize="13" fontFamily="'JetBrains Mono', monospace">18:30'da çık · 28 dk</text>
      </g>
    </svg>
  )
}

function StepText({ step, index }: { step: (typeof STEPS)[number]; index: number }) {
  return (
    <div data-step={index} className="absolute inset-0">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">{step.overline}</p>
      <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-0.01em] text-paper md:text-3xl">
        {step.title}
      </h3>
      <p className="mt-3 max-w-md text-base leading-[1.65] text-mist">{step.body}</p>
    </div>
  )
}

export default function HowItWorks() {
  const root = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      // çizgi uzunluklarını hazırla
      const drawPaths = ['route-1', 'route-2', 'route-3', 'chart-history', 'chart-forecast'].map(
        (name) => {
          const el = root.current?.querySelector<SVGPathElement>(`[data-scene="${name}"]`)
          if (el) {
            // jsdom'da getTotalLength yok — fallback sabit uzunluk
            const len =
              typeof el.getTotalLength === 'function' ? el.getTotalLength() : 1200
            gsap.set(el, { strokeDasharray: len, strokeDashoffset: len })
          }
          return el
        },
      )
      const [route1, route2, route3, history, forecast] = drawPaths

      // başlangıç metin durumları
      gsap.set('[data-step="1"], [data-step="2"]', { autoAlpha: 0, y: 20 })
      gsap.set('[data-scene="chart-axes"], [data-scene="chart-label-1"], [data-scene="chart-label-2"]', {
        opacity: 0,
      })

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=150%',
          pin: true,
          scrub: 0.5,
          onUpdate: (self) => {
            const idx = Math.min(2, Math.floor(self.progress * 3))
            setActive((prev) => (prev === idx ? prev : idx))
          },
        },
      })

      // Adım 1 — rotalar sırayla çizilir (0 → 1)
      if (route1) tl.to(route1, { strokeDashoffset: 0, duration: 0.5 }, 0)
      if (route2) tl.to(route2, { strokeDashoffset: 0, duration: 0.4 }, 0.35)
      if (route3) tl.to(route3, { strokeDashoffset: 0, duration: 0.4 }, 0.6)

      // Adım 2'ye metin geçişi
      tl.to('[data-step="0"]', { autoAlpha: 0, y: -20, duration: 0.25, ease: 'power1.in' }, 1.0)
      tl.to('[data-step="1"]', { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power1.out' }, 1.2)

      // Adım 2 — chart belirir, geçmiş → tahmin (1.2 → 2.2)
      tl.to('[data-scene="chart-axes"], [data-scene="chart-label-1"], [data-scene="chart-label-2"]', { opacity: 1, duration: 0.2 }, 1.3)
      if (history) tl.to(history, { strokeDashoffset: 0, duration: 0.35 }, 1.4)
      if (forecast) tl.to(forecast, { strokeDashoffset: 0, duration: 0.5 }, 1.7)

      // Adım 3'e metin geçişi
      tl.to('[data-step="1"]', { autoAlpha: 0, y: -20, duration: 0.25, ease: 'power1.in' }, 2.1)
      tl.to('[data-step="2"]', { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power1.out' }, 2.3)

      // Adım 3 — öneri bayrağı (2.5 → 3)
      tl.fromTo(
        '[data-scene="flag"]',
        { opacity: 0, scale: 0.8, transformOrigin: '360px 348px' },
        { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(1.7)' },
        2.5,
      )
      tl.to({}, { duration: 0.2 }, 2.8) // sonda nefes payı
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="border-t border-ink-700/60 bg-ink-900/40">
      <div className="mx-auto flex min-h-[100dvh] max-w-7xl items-center px-6 py-16">
        <div className="grid w-full gap-10 lg:grid-cols-[45%_55%] lg:items-center">
          {/* Sol: progress + adım metinleri */}
          <div className="flex gap-6">
            <div className="flex flex-col items-center justify-center gap-3" aria-hidden="true">
              {STEPS.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-2.5 w-2.5 rounded-full transition-all duration-300',
                    active === i ? 'scale-[1.4] bg-cyan' : 'bg-ink-700',
                  )}
                />
              ))}
            </div>
            {reduced ? (
              <div className="space-y-12">
                {STEPS.map((s, i) => (
                  <div key={s.overline} className="relative">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">{s.overline}</p>
                    <h3 className="mt-3 font-display text-2xl font-semibold text-paper">{s.title}</h3>
                    <p className="mt-3 max-w-md text-mist">{s.body}</p>
                    <span className="sr-only">Adım {i + 1}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="relative h-56 flex-1 md:h-48">
                {STEPS.map((s, i) => (
                  <StepText key={s.overline} step={s} index={i} />
                ))}
              </div>
            )}
          </div>

          {/* Sağ: sahne */}
          <div className="mx-auto w-full max-w-xl">
            <Scene />
          </div>
        </div>
      </div>
    </section>
  )
}
