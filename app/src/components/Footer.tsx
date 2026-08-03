import { Link } from 'react-router'

const PRODUCT_LINKS = [
  { to: '/planla', label: 'Rota Planlayıcı' },
  { to: '/nasil-calisir', label: 'Nasıl Çalışır' },
  { to: '/sss', label: 'SSS & API' },
  { to: '/hakkinda', label: 'Hakkında' },
]

const RESOURCE_LINKS = [
  { to: '/sss', label: 'Gerekli Google API\'leri' },
  { to: '/nasil-calisir', label: 'Tahmin Modeli Notları' },
  { to: '/nasil-calisir', label: 'Routes API Entegrasyonu' },
]

const LEGAL_LINKS = [
  { to: '/hakkinda', label: 'KVKK Aydınlatma Metni' },
  { to: '/hakkinda', label: 'Kullanım Şartları' },
]

/** Dekoratif akan rota çizgisi (dash loop; reduced-motion'da statik) */
function RouteDecoration() {
  return (
    <svg
      viewBox="0 0 1200 80"
      className="h-16 w-full text-cyan"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <path
        d="M 0 60 C 200 60, 300 20, 500 30 C 700 40, 800 65, 1000 45 C 1080 37, 1140 30, 1200 32"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      <path
        d="M 0 60 C 200 60, 300 20, 500 30 C 700 40, 800 65, 1000 45 C 1080 37, 1140 30, 1200 32"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="60 180"
        className="animate-route-flow"
      />
      <circle cx="14" cy="59" r="4" fill="currentColor" />
      <circle cx="1186" cy="32" r="4" fill="#34D399" />
    </svg>
  )
}

function LinkColumn({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.label}>
            <Link to={l.to} className="text-sm text-mist transition-colors hover:text-cyan">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Footer() {
  return (
    <footer className="border-t border-ink-700/60 bg-ink-900">
      <RouteDecoration />
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <Link to="/" className="flex items-center gap-2.5" aria-label="YolZeka ana sayfa">
              <img src="/logo.svg" alt="" width={32} height={32} className="rounded-lg" />
              <span className="font-display text-xl font-bold tracking-tight text-paper">
                Yol<span className="text-cyan">Zeka</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist">
              İki nokta gir; alternatif rotaları haritada gör, zaman serisi modeliyle en iyi çıkış
              anını yakala.
            </p>
          </div>
          <LinkColumn title="Ürün" links={PRODUCT_LINKS} />
          <LinkColumn title="Kaynaklar" links={RESOURCE_LINKS} />
          <LinkColumn title="Yasal" links={LEGAL_LINKS} />
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-ink-700/60 pt-6 text-xs text-faint md:flex-row md:items-center md:justify-between">
          <p>© 2025 YolZeka — Google Maps Platform verileriyle güçlendirilmiştir.</p>
          <p>Harita verileri © Google — rota ve trafik bilgileri Google Routes API ile sağlanır.</p>
        </div>
      </div>
    </footer>
  )
}
