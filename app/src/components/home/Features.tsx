import { useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'
import { Map, Route, ChartLine, Navigation, CornerUpRight, CornerUpLeft, ArrowUp } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { fixGradientSplitWords } from '@/lib/splitTextGradient'
import { cn } from '@/lib/utils'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

const CARD =
  'group rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-6 transition-all duration-200 hover:-translate-y-1 hover:border-cyan/50'

function CardHeader({
  icon: Icon,
  title,
  desc,
}: {
  icon: typeof Map
  title: string
  desc: string
}) {
  return (
    <div>
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800 text-cyan">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.01em] text-paper">
        {title}
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-mist">{desc}</p>
    </div>
  )
}

/** Kart A — WebGL harita (API anahtarı olmadan poster mock + tilt toggle) */
function MapCard() {
  const [tilt, setTilt] = useState(false)
  return (
    <div className={cn(CARD, 'col-span-12 flex flex-col lg:col-span-7 lg:row-span-2')}>
      <CardHeader
        icon={Map}
        title="Işık hızında vektör harita"
        desc="WebGL ile render edilen koyu temalı vektör harita; eğ, döndür, yakınlaş. Rota çizgileri her zaman okunaklı."
      />
      <div className="relative mt-5 flex-1 overflow-hidden rounded-xl border border-ink-700" style={{ perspective: '800px' }}>
        <div
          className="h-full min-h-[280px] w-full transition-transform duration-500"
          style={{ transform: tilt ? 'rotateX(45deg) scale(1.15)' : 'none', transformOrigin: 'center bottom' }}
        >
          <img
            src="/hero-map-poster.png"
            alt="Koyu temalı şehir haritası üzerinde cyan ve violet rota çizgileri"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </div>
        <button
          type="button"
          onClick={() => setTilt((v) => !v)}
          className="absolute bottom-3 right-3 rounded-full border border-ink-700 bg-ink-950/80 px-4 py-1.5 text-xs font-semibold text-cyan backdrop-blur transition hover:border-cyan/60"
          aria-pressed={tilt}
        >
          {tilt ? '2D görünüm' : '45° eğ'}
        </button>
        <span className="absolute left-3 top-3 rounded-full bg-ink-950/80 px-3 py-1 font-mono text-[11px] text-faint backdrop-blur">
          WebGL · Map ID
        </span>
      </div>
    </div>
  )
}

/** Kart B — alternatif rotalar mock */
function RoutesCard() {
  const routes = [
    { name: 'D-100 üzerinden', time: '28 dk', color: '#22D3EE', active: true },
    { name: 'Sahil yolu', time: '33 dk', color: '#A78BFA', active: false },
    { name: 'Bağdat Caddesi', time: '38 dk', color: '#7C8DB5', active: false },
  ]
  return (
    <div className={cn(CARD, 'col-span-12 lg:col-span-5')}>
      <CardHeader
        icon={Route}
        title="Üç alternatif, net karşılaştırma"
        desc="Her rota; süre, mesafe ve trafik gecikmesiyle renk kodlu olarak listelenir."
      />
      <ul className="mt-5 space-y-2.5">
        {routes.map((r) => (
          <li
            key={r.name}
            className="group/r flex items-center gap-3 rounded-xl border border-ink-700/60 bg-ink-800/60 px-4 py-3 transition-colors hover:border-cyan/40"
          >
            <svg viewBox="0 0 48 12" className="h-3 w-12 shrink-0" fill="none" aria-hidden="true">
              <path
                d="M 2 8 C 14 2, 22 10, 34 5 C 40 3, 44 4, 46 4"
                stroke={r.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                className="transition-[filter] duration-200 group-hover/r:drop-shadow-[0_0_6px_currentColor]"
              />
            </svg>
            <span className="flex-1 text-sm text-mist">{r.name}</span>
            <span
              className={cn('font-mono text-sm font-semibold tabular', r.active ? 'text-cyan' : 'text-paper')}
            >
              {r.time}
            </span>
            {r.active && (
              <span className="rounded-full bg-cyan/15 px-2 py-0.5 text-[11px] font-semibold text-cyan">
                en hızlı
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Kart C — zaman serisi mini chart (çizgi kendini çizer) */
function ForecastCard() {
  const pathRef = useRef<SVGPathElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      const p = pathRef.current
      if (!p) return
      const len = typeof p.getTotalLength === 'function' ? p.getTotalLength() : 800
      if (reduced) return
      gsap.fromTo(
        p,
        { strokeDasharray: len, strokeDashoffset: len },
        {
          strokeDashoffset: 0,
          duration: 1.4,
          ease: 'expo.out',
          scrollTrigger: { trigger: p, start: 'top 85%', once: true },
        },
      )
    },
    { dependencies: [reduced] },
  )

  return (
    <div className={cn(CARD, 'col-span-12 lg:col-span-5')}>
      <CardHeader
        icon={ChartLine}
        title="Zaman serisi tahmini"
        desc="Gelecek 2 saatin trafiği, 5 dk çözünürlükte."
      />
      <svg viewBox="0 0 300 110" className="mt-5 w-full" fill="none" role="img" aria-label="Tahmin grafiği: düz cyan geçmiş, kesikli violet gelecek çizgisi">
        <g stroke="#1B2740" strokeWidth="1">
          <line x1="10" y1="20" x2="290" y2="20" />
          <line x1="10" y1="50" x2="290" y2="50" />
          <line x1="10" y1="80" x2="290" y2="80" />
        </g>
        <path
          ref={pathRef}
          d="M 10 66 C 40 66, 55 60, 80 62 C 105 64, 120 74, 145 70 L 150 70 C 175 66, 190 30, 220 34 C 250 38, 270 46, 290 42"
          stroke="#A78BFA"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M 10 66 C 40 66, 55 60, 80 62 C 105 64, 120 74, 150 70"
          stroke="#22D3EE"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line x1="220" y1="14" x2="220" y2="96" stroke="#34D399" strokeWidth="1.5" strokeDasharray="2 4" />
        <circle cx="220" cy="34" r="4" fill="#34D399" />
        <text x="150" y="104" fill="#5B6B85" fontSize="9" fontFamily="'JetBrains Mono', monospace">şimdi</text>
        <text x="270" y="104" fill="#5B6B85" fontSize="9" fontFamily="'JetBrains Mono', monospace">+2sa</text>
      </svg>
    </div>
  )
}

/** Kart D — adım adım navigasyon mock + CSS telefon */
function NavigationCard() {
  const steps = [
    { icon: ArrowUp, text: "Barbaros Bulvarı'na devam et", dist: '1.2 km' },
    { icon: CornerUpRight, text: "Beşiktaş'a dön", dist: '450 m' },
    { icon: CornerUpLeft, text: 'Dolmabahçe Caddesi\'ne gir', dist: '800 m' },
  ]
  return (
    <div className={cn(CARD, 'col-span-12 lg:col-span-7')}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="flex-1">
          <CardHeader
            icon={Navigation}
            title="Adım adım navigasyon"
            desc="Seçtiğin rotada her dönüş, mesafesiyle birlikte net ve sakin bir listede."
          />
          <ul className="mt-5 space-y-2.5">
            {steps.map((s) => (
              <li
                key={s.text}
                className="flex items-center gap-3 rounded-xl border border-ink-700/60 bg-ink-800/60 px-4 py-3"
              >
                <s.icon className="h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span className="flex-1 text-sm text-paper">{s.text}</span>
                <span className="font-mono text-xs tabular text-faint">{s.dist}</span>
              </li>
            ))}
          </ul>
        </div>
        {/* CSS telefon çerçevesi */}
        <div
          aria-hidden="true"
          className="mx-auto w-28 shrink-0 rounded-[1.6rem] border border-ink-700 bg-ink-800 p-1.5 shadow-glow transition-transform duration-200 group-hover:scale-[1.02]"
        >
          <div className="relative h-52 overflow-hidden rounded-[1.2rem] bg-gradient-to-b from-ink-900 to-ink-950">
            <div className="mx-auto mt-1.5 h-1.5 w-10 rounded-full bg-ink-700" />
            <svg viewBox="0 0 100 190" className="absolute inset-0 h-full w-full" fill="none">
              <path d="M 50 185 C 50 140, 30 120, 48 90 C 66 60, 50 40, 55 8" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 5" className="animate-route-flow" />
              <circle cx="50" cy="180" r="4" fill="#22D3EE" />
              <circle cx="55" cy="10" r="4" fill="#34D399" />
            </svg>
            <div className="absolute bottom-2 left-2 right-2 rounded-lg bg-ink-950/90 px-2 py-1.5 text-center font-mono text-[10px] text-cyan backdrop-blur">
              28 dk · 9.4 km
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Features() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const splits: SplitText[] = []
      const titleSplit = new SplitText('[data-feat="title"]', { type: 'words' })
      splits.push(titleSplit)
      fixGradientSplitWords(titleSplit)
      gsap.from(titleSplit.words, {
        y: 20,
        opacity: 0,
        stagger: 0.05,
        duration: 0.6,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
      // not: from() + scrollTrigger bu kurulumda bitiş değerlerini başlangıç
      // durumundan (opacity:0) kaydediyor — animasyon 0→0 oynuyor ve kartlar
      // görünmez kalıyor. Açık uç değerli fromTo ile çalışır.
      gsap.fromTo(
        '[data-feat="grid"] > *',
        { y: 48, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          stagger: 0.12,
          duration: 0.8,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: root.current?.querySelector('[data-feat="grid"]'),
            start: 'top 80%',
            once: true,
          },
        },
      )
      return () => splits.forEach((s) => s.revert())
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">Özellikler</p>
          <h2
            data-feat="title"
            className="mt-3 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-paper md:text-[44px]"
          >
            Her şey <span className="text-gradient">tek ekranda.</span>
          </h2>
        </div>
        <div data-feat="grid" className="mt-12 grid grid-cols-12 gap-5">
          <MapCard />
          <RoutesCard />
          <ForecastCard />
          <NavigationCard />
        </div>
      </div>
    </section>
  )
}
