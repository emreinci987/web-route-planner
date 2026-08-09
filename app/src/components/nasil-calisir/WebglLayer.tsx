import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Check } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const BULLETS = [
  '45° tilt & heading kontrolü',
  'Koyu vektör stil (özel JSON)',
  'GPU hızlandırmalı polyline render',
  'WebGL desteklenmezse raster fallback',
]

/** Örnek rota polyline'ı — harita panelinin üzerinde çizilir */
function DemoRoute({ pathRef }: { pathRef: React.RefObject<SVGPathElement | null> }) {
  return (
    <svg
      viewBox="0 0 640 400"
      className="pointer-events-none absolute inset-0 h-full w-full"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <path
        d="M 60 340 C 180 300, 230 250, 330 220 C 430 190, 500 150, 590 70"
        stroke="#22D3EE"
        strokeOpacity="0.25"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        ref={pathRef}
        d="M 60 340 C 180 300, 230 250, 330 220 C 430 190, 500 150, 590 70"
        stroke="#22D3EE"
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={0}
        style={{ filter: 'drop-shadow(0 0 8px rgba(34,211,238,0.6))' }}
      />
      <circle cx="60" cy="340" r="7" fill="#22D3EE" />
      <circle cx="590" cy="70" r="7" fill="#34D399" />
    </svg>
  )
}

/**
 * Section 3 — Katman 1: WebGL Harita (pinned)
 * Scroll scrub: progress 0→0.5 tilt/heading, 0.5→1 rota polyline çizimi.
 * prefers-reduced-motion: pin yok, içerik düz akar.
 */
export default function WebglLayer() {
  const root = useRef<HTMLElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const routeRef = useRef<SVGPathElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      // reduced-motion'da içerik görünür kalsın
      if (reduced) return

      gsap.from('[data-webgl="bullet"]', {
        x: -20,
        opacity: 0,
        stagger: 0.08,
        duration: 0.5,
        ease: 'expo.out',
        scrollTrigger: { trigger: '[data-webgl="bullets"]', start: 'top 80%', once: true },
      })

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top+=64',
          end: '+=120%',
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
        },
      })

      // 0 → 0.5: tilt + heading dönüşü
      tl.fromTo(
        mapRef.current,
        { rotateX: 0, rotateZ: 0, scale: 1 },
        { rotateX: 45, rotateZ: -18, scale: 1.18, duration: 0.5 },
        0,
      )
      // 0.5 → 1: rota polyline çizimi
      tl.fromTo(
        routeRef.current,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.5 },
        0.5,
      )

      return () => gsap.set('[data-webgl]', { clearProps: 'all' })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} id="webgl-harita" className="scroll-mt-16 overflow-hidden">
      <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl items-center gap-10 px-6 py-16 md:py-24 lg:grid-cols-2 lg:gap-14">
        {/* sol metin */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
            Katman 01 — Görselleştirme
          </p>
          <h3 className="mt-3 text-balance font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-4xl">
            Piksel değil, <span className="text-gradient">vektör</span>.
          </h3>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-mist">
            Google Maps'in WebGL tabanlı vektör haritaları; 45° eğim, akıcı zoom ve 60fps render
            sağlar. Rota çizgilerimiz haritayla aynı GPU bağlamında yaşar — bu yüzden kaydırma
            hissiyatı tereyağı gibidir.
          </p>
          <ul data-webgl="bullets" className="mt-7 space-y-3.5">
            {BULLETS.map((b) => (
              <li key={b} data-webgl="bullet" className="flex items-start gap-3 text-sm text-mist">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald/15 text-emerald">
                  <Check className="h-3 w-3" />
                </span>
                {b}
              </li>
            ))}
          </ul>
        </div>

        {/* sağ: mini harita demo (API anahtarı gerektirmeyen poster + tilt/heading simülasyonu) */}
        <div className="relative" style={{ perspective: '1000px' }}>
          <div
            ref={mapRef}
            className="relative overflow-hidden rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 will-change-transform"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <img
              src="/hero-map-poster.png"
              alt="Koyu vektör harita demosu — scroll ile 45 derece eğilir ve rota çizgisi çizilir"
              className="aspect-[8/5] w-full object-cover"
              loading="lazy"
            />
            <DemoRoute pathRef={routeRef} />
            <span className="absolute left-3 top-3 rounded-full bg-ink-950/80 px-3 py-1 font-mono text-[11px] text-faint backdrop-blur">
              WebGL · Map ID · 60fps
            </span>
            <span className="absolute bottom-3 right-3 rounded-full bg-ink-950/80 px-3 py-1 font-mono text-[11px] text-cyan backdrop-blur">
              tilt 45° · heading
            </span>
          </div>
          <p className="mt-3 text-center text-xs text-faint">
            Kaydırdıkça harita eğilir, rota çizgisi çizilir — scroll'a bağlı demo.
          </p>
        </div>
      </div>
    </section>
  )
}
