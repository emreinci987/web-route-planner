import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '@/App'

const renderRoute = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

describe('/nasil-calisir', () => {
  it('hero başlığını ve katman bölümlerini render eder', () => {
    renderRoute('/nasil-calisir')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('geleceği')
    // üç katman anchor chip'i
    for (const label of ['WebGL Harita', 'Routes API', 'Tahmin Modeli']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('Routes API parametre tablosunu ve kod vitrinini gösterir', () => {
    renderRoute('/nasil-calisir')
    expect(screen.getByText('computeRoutes.request.json')).toBeInTheDocument()
    expect(screen.getByText('TRAFFIC_AWARE_OPTIMAL')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /panoya kopyala/i })).toBeInTheDocument()
  })

  it('interaktif tahmin grafiği kontrollerini sunar', () => {
    renderRoute('/nasil-calisir')
    const group = screen.getByRole('radiogroup', { name: 'Haftanın günü' })
    expect(group).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(7)
    expect(radios.filter((r) => r.getAttribute('aria-checked') === 'true')).toHaveLength(1)
    // gün değiştirme
    fireEvent.click(screen.getByRole('radio', { name: 'Paz' }))
    expect(screen.getByRole('radio', { name: 'Paz' })).toHaveAttribute('aria-checked', 'true')
    // slider + canlı öneri
    expect(screen.getByRole('slider')).toBeInTheDocument()
  })
})

describe('/sss', () => {
  it('gerekli API kartlarını ve kurulum adımlarını listeler', () => {
    renderRoute('/sss')
    for (const name of ['Maps JavaScript API', 'Routes API', 'Places API (New)', 'Roads API']) {
      expect(screen.getByText(name)).toBeInTheDocument()
    }
    expect(screen.getByText('VITE_GOOGLE_MAPS_KEY')).toBeInTheDocument()
  })

  it('arama accordion listesini canlı filtreler', async () => {
    renderRoute('/sss')
    const box = screen.getByRole('searchbox', { name: 'Soruda ara' })
    fireEvent.change(box, { target: { value: 'kota' } })
    // debounce 200ms — sonucu bekle
    expect(await screen.findByRole('button', { name: /Kota aşımı nasıl önlenir/ })).toBeInTheDocument()
    expect(screen.queryByText('Toplu taşıma destekleniyor mu?')).not.toBeInTheDocument()
    expect(screen.getByText('2 soru bulundu')).toBeInTheDocument()
  })

  it('sonuç yoksa boş durum mesajı gösterir', async () => {
    renderRoute('/sss')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Soruda ara' }), {
      target: { value: 'zzzzqqq' },
    })
    expect(await screen.findByText('Sonuç yok — farklı bir kelime dene')).toBeInTheDocument()
  })

  it('accordion klavye/tıklama ile açılır ve tab değiştirir', async () => {
    renderRoute('/sss')
    const trigger = screen.getByRole('button', { name: /Tahmin ne kadar güvenilir/ })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    // Teknik tab'ına geç
    fireEvent.click(screen.getByRole('tab', { name: 'Teknik' }))
    expect(await screen.findByText('Model nerede çalışıyor?')).toBeInTheDocument()
    expect(screen.queryByText('Ücretli mi?')).not.toBeInTheDocument()
  })
})
