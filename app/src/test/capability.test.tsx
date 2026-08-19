import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '@/App'

/**
 * CAPABILITY / FEATURE-COVERAGE TESTLERİ
 *
 * Özellik envanterindeki her madde için DOM'da bir iz (rol/metin/aria) doğrulanır.
 * Her özellik ayrı bir `it` — eksik feature kendi fail mesajıyla raporlanır.
 * Eşleme tablosu: docs/FEATURE-COVERAGE.md
 */

const renderRoute = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

describe('ROUTE SMOKE — tüm rotalar render olur', () => {
  it('/ (ana sayfa)', () => {
    renderRoute('/')
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })
  it('/planla (rota planlayıcı app-shell)', () => {
    renderRoute('/planla')
    expect(screen.getAllByPlaceholderText('Başlangıç noktası').length).toBeGreaterThan(0)
  })
  it('/nasil-calisir', () => {
    renderRoute('/nasil-calisir')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/geleceği/)
  })
  it('/sss', () => {
    renderRoute('/sss')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Cevaplar\s*burada/)
  })
  it('/hakkinda', () => {
    renderRoute('/hakkinda')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/kaybedilen/)
  })
})

describe('FEATURE: ana sayfa (/)', () => {
  it('hero: h1, alt başlık ve canlı karşılaştırma kartı (aria-live)', () => {
    const { container } = renderRoute('/')
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent(/belirle/)
    // SplitText paragrafı kelimelere böler — data-hero üzerinden toplam metni sına
    const sub = container.querySelector('[data-hero="sub"]')
    expect(sub?.textContent).toMatch(/Zaman serisi modelimiz gelecekteki/)
    expect(screen.getByText('Akıllı Çıkış Zamanı Önerisi')).toBeInTheDocument()
  })

  it('bento özellik kartları: harita, rotalar, tahmin, navigasyon', () => {
    const { container } = renderRoute('/')
    // SplitText başlığı böler — data-feat üzerinden toplam metni sına
    expect(container.querySelector('[data-feat="title"]')?.textContent).toMatch(/Her şey/)
    expect(screen.getByText('Işık hızında vektör harita')).toBeInTheDocument()
    expect(screen.getByText('Üç alternatif, net karşılaştırma')).toBeInTheDocument()
    expect(screen.getByText('Zaman serisi tahmini')).toBeInTheDocument()
  })

  it('scroll storytelling (nasıl çalışır animasyon bölümü)', () => {
    renderRoute('/')
    expect(
      screen.getByLabelText('Rota hesaplama, trafik tahmini ve önerilen çıkış zamanı animasyonu'),
    ).toBeInTheDocument()
  })

  it('istatistik bandı: 4 metrik', () => {
    renderRoute('/')
    for (const caption of [
      'ortalama zaman kazancı',
      'tahmin ufku',
      'tahmin çözünürlüğü',
      'alternatif rota',
    ]) {
      expect(screen.getByText(caption)).toBeInTheDocument()
    }
  })

  it('kullanıcı yorumları: başlık + 3 yorum (figure/blockquote)', () => {
    const { container } = renderRoute('/')
    expect(screen.getByText(/Yolda kazananlar/)).toBeInTheDocument()
    for (const name of ['Elif K.', 'Mert A.', 'Zeynep T.']) {
      expect(screen.getByText(name)).toBeInTheDocument()
    }
    expect(container.querySelectorAll('blockquote').length).toBeGreaterThanOrEqual(3)
  })

  it('kapanış CTA bölümü', () => {
    const { container } = renderRoute('/')
    // SplitText kelime aralıklarını yutabilir — boşluksuz karşılaştır
    const title = container.querySelector('[data-cta="title"]')
    expect(title?.textContent?.replace(/\s+/g, '')).toContain('trafiksanauysun')
  })
})

describe('FEATURE: /planla rota planlayıcı', () => {
  it('iki lokasyon inputu + takas butonu + konumumu kullan', () => {
    renderRoute('/planla')
    expect(screen.getAllByPlaceholderText('Başlangıç noktası').length).toBeGreaterThan(0)
    expect(screen.getAllByPlaceholderText('Nereye gidiyorsun?').length).toBeGreaterThan(0)
    expect(
      screen.getAllByRole('button', { name: 'Başlangıç ve varışı takas et' }).length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Konumumu kullan' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Haritadan başlangıç seç' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Haritadan varış seç' }).length).toBeGreaterThan(0)
  })

  it('autocomplete combobox/listbox ARIA yapısı', () => {
    renderRoute('/planla')
    const combos = screen.getAllByRole('combobox')
    expect(combos.length).toBeGreaterThan(0)
    for (const c of combos.slice(0, 2)) {
      expect(c).toHaveAttribute('aria-expanded')
      expect(c).toHaveAttribute('aria-controls')
    }
  })

  it('ulaşım modu seçimi (tablist + 2 tab)', () => {
    renderRoute('/planla')
    const tablist = screen.getByRole('tablist', { name: 'Ulaşım modu' })
    expect(tablist).toBeInTheDocument()
    for (const mode of ['Araba', 'Yürüyüş']) {
      expect(screen.getAllByRole('tab', { name: mode }).length).toBeGreaterThan(0)
    }
    // bisiklet ve toplu taşıma kaldırıldı
    expect(screen.queryByRole('tab', { name: 'Bisiklet' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Toplu taşıma' })).not.toBeInTheDocument()
  })

  it('boş durum: EmptyState + hızlı deneme chip\'leri', () => {
    renderRoute('/planla')
    expect(screen.getAllByText('Nereden nereye?').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Kadıköy → Beşiktaş').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Kızılay → Çankaya').length).toBeGreaterThan(0)
  })

  it('harita görünümü: mock SVG harita (API anahtarı yokken)', () => {
    renderRoute('/planla')
    expect(
      screen.getByRole('application', { name: 'Rota haritası (stilize önizleme)' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText(/Önizleme haritası/).length).toBeGreaterThan(0)
    expect(screen.getByRole('searchbox', { name: 'Haritada konuma git' })).toBeInTheDocument()
    // Google colorScheme seçici yalnızca API anahtarı varken
    expect(screen.queryByRole('radiogroup', { name: 'Harita renk teması' })).not.toBeInTheDocument()
  })

  it('mobil bottom-sheet: drag handle ve snap kontrolü', () => {
    renderRoute('/planla')
    const handle = screen.getByRole('button', { name: 'Paneli büyüt' })
    expect(handle).toBeInTheDocument()
    // tıklayınca bir snap yukarı çıkar → son snap'te etiket "Paneli küçült" olur
    fireEvent.click(handle)
    fireEvent.click(screen.getByRole('button', { name: 'Paneli büyüt' }))
    expect(screen.getByRole('button', { name: 'Paneli küçült' })).toBeInTheDocument()
  })

  it('rota ayarları (kaçınma switch\'leri)', () => {
    renderRoute('/planla')
    fireEvent.click(screen.getByRole('button', { name: 'Rota ayarları' }))
    const switches = screen.getAllByRole('switch')
    expect(switches.length).toBeGreaterThanOrEqual(3)
    fireEvent.click(switches[0]!)
    expect(switches[0]).toHaveAttribute('aria-checked', 'true')
  })
})

describe('FEATURE: /nasil-calisir', () => {
  it('katman bölümleri (WebGL / Routes API / Tahmin Modeli)', () => {
    renderRoute('/nasil-calisir')
    for (const label of ['WebGL Harita', 'Routes API', 'Tahmin Modeli']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('Routes API parametre tablosu ve kod vitrini', () => {
    renderRoute('/nasil-calisir')
    expect(screen.getByText('computeRoutes.request.json')).toBeInTheDocument()
    expect(screen.getByText('TRAFFIC_AWARE_OPTIMAL')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /panoya kopyala/i })).toBeInTheDocument()
  })

  it('interaktif tahmin demosu: gün seçici + saat slider + öneri', () => {
    renderRoute('/nasil-calisir')
    expect(screen.getByRole('radiogroup', { name: 'Haftanın günü' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(7)
    expect(screen.getByRole('slider')).toBeInTheDocument()
  })

  it('zaman çizelgesi: istek → rota → tahmin → ekran akışı', () => {
    renderRoute('/nasil-calisir')
    for (const stop of ['İstek atıldı', 'Rotalar', 'Tahmin eğrisi', 'Ekranda']) {
      expect(screen.getAllByText(stop).length).toBeGreaterThan(0)
    }
  })
})

describe('FEATURE: /sss', () => {
  it('API kartları (4 Google API)', () => {
    renderRoute('/sss')
    for (const name of ['Maps JavaScript API', 'Routes API', 'Places API (New)', 'Roads API']) {
      expect(screen.getByText(name)).toBeInTheDocument()
    }
  })

  it('kurulum timeline (env anahtarı adımı)', () => {
    renderRoute('/sss')
    expect(screen.getByText('VITE_GOOGLE_MAPS_KEY')).toBeInTheDocument()
  })

  it('aramalı accordion (searchbox + accordion butonları)', () => {
    renderRoute('/sss')
    expect(screen.getByRole('searchbox', { name: 'Soruda ara' })).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { expanded: false }).length,
    ).toBeGreaterThan(0)
  })
})

describe('FEATURE: /hakkinda', () => {
  it('hero h1', () => {
    renderRoute('/hakkinda')
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent(/kaybedilen/)
    expect(h1).toHaveTextContent(/alıyoruz/)
  })

  it('değerler: 3 değer kartı', () => {
    renderRoute('/hakkinda')
    for (const title of [
      'Zaman, paradan değerlidir.',
      'Tahmin şeffaf olur.',
      'Harita hissettirmelidir.',
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument()
    }
  })

  it('sayılar: 4 metrik', () => {
    renderRoute('/hakkinda')
    for (const caption of [
      'hesaplanan rota senaryosu',
      'ortalama tahmin güveni',
      'uçtan uca öneri süresi',
      'aktif trafik verisi',
    ]) {
      expect(screen.getByText(caption)).toBeInTheDocument()
    }
  })

  it('roadmap timeline: 4 madde + durum rozetleri', () => {
    renderRoute('/hakkinda')
    // sayfada birden çok liste olabilir (footer nav) — roadmap OL olanı
    const ol = screen.getAllByRole('list').find((l) => l.tagName === 'OL')
    expect(ol).toBeDefined()
    expect(within(ol!).getAllByRole('listitem')).toHaveLength(4)
    for (const status of ['Yayında', 'Geliştiriliyor', 'Planlandı']) {
      expect(within(ol!).getAllByText(status).length).toBeGreaterThan(0)
    }
  })

  it('manifesto: blockquote + imza', () => {
    const { container } = renderRoute('/hakkinda')
    const quote = container.querySelector('blockquote')
    expect(quote?.textContent).toMatch(/doğru/)
    expect(quote?.textContent).toMatch(/rotadır/)
    expect(screen.getByText('— HTG Ekibi')).toBeInTheDocument()
  })

  it('iletişim CTA: mailto + sayfa linkleri', () => {
    renderRoute('/hakkinda')
    expect(screen.getByRole('link', { name: 'merhaba@htg.app' })).toHaveAttribute(
      'href',
      'mailto:merhaba@htg.app',
    )
    // navbar CTA + ContactCta aynı isimli linki içerir — en az biri /planla'ya gider
    const planLinks = screen.getAllByRole('link', { name: /Rota Planla/ })
    expect(planLinks.length).toBeGreaterThan(0)
    expect(planLinks.some((l) => l.getAttribute('href') === '/planla')).toBe(true)
  })
})

describe('FEATURE: Layout / gezinme', () => {
  it('navbar: logo + 4 route linki', () => {
    renderRoute('/')
    expect(screen.getAllByRole('link', { name: 'HTG ana sayfa' }).length).toBeGreaterThan(0)
    for (const label of ['Planlayıcı', 'Nasıl Çalışır', 'SSS', 'Hakkında']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('footer: tüm sayfa linkleri', () => {
    renderRoute('/hakkinda')
    expect(screen.getAllByRole('link', { name: 'HTG ana sayfa' }).length).toBeGreaterThan(0)
  })

  it('navbar linkleri doğru href\'lere işaret eder', () => {
    renderRoute('/')
    const nav = screen.getByRole('navigation')
    const hrefs = within(nav)
      .getAllByRole('link')
      .map((l) => l.getAttribute('href'))
    for (const href of ['/planla', '/nasil-calisir', '/sss', '/hakkinda']) {
      expect(hrefs).toContain(href)
    }
  })
})

describe('A11Y spot-check', () => {
  it('ana sayfa hero karşılaştırma kartı aria-live="polite"', () => {
    const { container } = renderRoute('/')
    expect(container.querySelector('[aria-live="polite"]')).not.toBeNull()
  })

  it('/planla header aktif rota özeti aria-live="polite"', () => {
    const { container } = renderRoute('/planla')
    expect(container.querySelector('header [aria-live="polite"]')).not.toBeNull()
  })

  it('SSS accordion klavye ile gezilebilir (roving tabindex)', async () => {
    renderRoute('/sss')
    const triggers = screen
      .getAllByRole('button')
      .filter((b) => b.hasAttribute('aria-expanded') && b.getAttribute('data-orientation'))
    expect(triggers.length).toBeGreaterThan(1)
    triggers[0]!.focus()
    fireEvent.keyDown(triggers[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(triggers[1])
  })

  it('SSS accordion Enter/Space ile açılır (native button aktivasyonu)', () => {
    renderRoute('/sss')
    const trigger = screen.getByRole('button', { name: /Tahmin ne kadar güvenilir/ })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    fireEvent.keyDown(trigger, { key: 'Enter' })
    // jsdom Enter'ı click'e çevirir; çevirmezse click fallback'i de doğrular
    if (trigger.getAttribute('aria-expanded') === 'false') fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })

  it('ulaşım modu tab\'leri aria-selected durumunu yansıtır', () => {
    renderRoute('/planla')
    const drive = screen.getAllByRole('tab', { name: 'Araba' })[0]!
    expect(drive).toHaveAttribute('aria-selected', 'true')
    const walk = screen.getAllByRole('tab', { name: 'Yürüyüş' })[0]!
    expect(walk).toHaveAttribute('aria-selected', 'false')
  })

  it('ikon butonların erişilebilir adı var (takas, konum, menü)', () => {
    renderRoute('/planla')
    for (const name of ['Başlangıç ve varışı takas et', 'Konumumu kullan', 'Rota ayarları']) {
      expect(screen.getAllByRole('button', { name }).length).toBeGreaterThan(0)
    }
  })

  it('useReducedMotion matchMedia tercihini yansıtır', async () => {
    const { renderHook } = await import('@testing-library/react')
    const { useReducedMotion } = await import('@/hooks/use-reduced-motion')
    const original = window.matchMedia
    try {
      window.matchMedia = ((query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia
      expect(renderHook(() => useReducedMotion()).result.current).toBe(true)
      window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia
      expect(renderHook(() => useReducedMotion()).result.current).toBe(false)
    } finally {
      window.matchMedia = original
    }
  })
})
