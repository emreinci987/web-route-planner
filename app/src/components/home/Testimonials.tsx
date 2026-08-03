import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Quote } from 'lucide-react'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const TESTIMONIALS = [
  {
    avatar: '/avatar-1.png',
    name: 'Elif K.',
    role: 'Ürün Tasarımcısı',
    route: 'Kadıköy→Levent',
    quote:
      "'30 dakika bekle, 9 dakika kazan' dedi, gerçekten kazandım. Artık akşam trafiğine kahve molasıyla giriyorum.",
  },
  {
    avatar: '/avatar-2.png',
    name: 'Mert A.',
    role: 'Lojistik Operasyon Müdürü',
    route: 'Depo→Müşteri',
    quote:
      'Saha ekibine çıkış saatlerini YolZeka önerisiyle veriyoruz. Gecikme oranımız gözle görülür düştü.',
  },
  {
    avatar: '/avatar-3.png',
    name: 'Zeynep T.',
    role: 'Günlük Sürücü',
    route: 'Ev→Kampüs',
    quote:
      'Alternatif rotalar haritada renk renk; hangisinin neden hızlı olduğunu görüyorum. Tahmin grafiği bağımlılık yapıyor.',
  },
]

export default function Testimonials() {
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('[data-testimonial]', {
        y: 40,
        opacity: 0,
        stagger: 0.15,
        duration: 0.7,
        ease: 'expo.out',
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  return (
    <section ref={root} className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
            Kullanıcı Yorumları
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-paper md:text-[44px]">
            Yolda kazananlar <span className="text-gradient">anlatıyor.</span>
          </h2>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure
              key={t.name}
              data-testimonial
              className="group relative rounded-2xl border border-ink-700 border-t-white/5 bg-ink-900 p-6 transition-transform duration-300 hover:-translate-y-1.5"
            >
              <Quote
                className="absolute -top-3 left-5 h-7 w-7 rounded-full bg-ink-900 p-1 text-cyan"
                aria-hidden="true"
              />
              <span className="inline-block rounded-full border border-ink-700 bg-ink-800 px-3 py-1 font-mono text-[11px] text-faint">
                {t.route}
              </span>
              <blockquote className="mt-4 text-base leading-[1.65] text-paper">
                {t.quote}
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <img
                  src={t.avatar}
                  alt={`${t.name} avatarı`}
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-full border-2 border-cyan/60 object-cover transition-transform duration-300 group-hover:scale-[1.08]"
                />
                <div>
                  <p className="text-sm font-semibold text-paper">{t.name}</p>
                  <p className="text-xs text-faint">{t.role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
