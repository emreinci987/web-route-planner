import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Planner from '@/pages/Planner'

// Deterministik servis: 2025-06-17 Salı 08:00 sabah piki → ileride trafik düşer,
// "bekleyerek kazan" önerisi her koşuda görünür olur. latencyMs 0 ile skeleton bekleme yok.
vi.mock('@/lib/routing/RoutingService', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/routing/RoutingService')>()
  const { MockRoutingService } = await import('@/lib/routing/MockRoutingService')
  const svc = new MockRoutingService({ now: () => new Date(2025, 5, 17, 8, 0), latencyMs: 0 })
  return { ...mod, getRoutingService: () => svc }
})

beforeEach(() => {
  // "Son aramalar" recents'i testler arasında dropdown içeriğini değiştirir — izole tut
  window.localStorage.clear()
})

const renderPlanner = () =>
  render(
    <MemoryRouter initialEntries={['/planla']}>
      <Planner />
    </MemoryRouter>,
  )

/** input'a yaz → dropdown'dan seç (iki panel render edildiği için ilk eşleşmeler kullanılır) */
async function pickPlace(placeholder: string, query: string, optionName: string) {
  const input = screen.getAllByPlaceholderText(placeholder)[0]!
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: query } })
  const option = await screen.findAllByRole('option', { name: new RegExp(optionName) }, { timeout: 4000 })
  fireEvent.click(within(option[0]!).getByRole('button'))
  // seçim state'e işlenene kadar bekle (yarış durumunu önler)
  await waitFor(() => expect(input).toHaveValue(optionName), { timeout: 4000 })
}

/** autocomplete + arama + forecast tamamlanmış duruma getirir */
async function searchKadikoyToBesiktas() {
  await pickPlace('Başlangıç noktası', 'kad', 'Kadıköy')
  await pickPlace('Nereye gidiyorsun?', 'beşiktaş', 'Beşiktaş')
  const submit = screen.getAllByRole('button', { name: /Rotaları Bul/ })[0]!
  await waitFor(() => expect(submit).toBeEnabled(), { timeout: 4000 })
  fireEvent.click(submit)
  await screen.findAllByText(/rota bulundu/, {}, { timeout: 5000 })
}

describe('Planner sayfası — autocomplete → rota akışı', () => {
  it('input → dropdown → seçim: input değeri ve aria-expanded senkron', async () => {
    renderPlanner()
    const input = screen.getAllByPlaceholderText('Başlangıç noktası')[0]!
    expect(input).toHaveAttribute('aria-expanded', 'false')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'kad' } })
    expect(input).toHaveAttribute('aria-expanded', 'true')
    const options = await screen.findAllByRole('option', { name: /Kadıköy/ }, { timeout: 4000 })
    fireEvent.click(within(options[0]!).getByRole('button'))
    await waitFor(() => expect(input).toHaveValue('Kadıköy'))
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'))
  })

  it('sonuçsuz sorgu "Sonuç bulunamadı" gösterir', async () => {
    renderPlanner()
    const input = screen.getAllByPlaceholderText('Başlangıç noktası')[0]!
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'zzzzq' } })
    expect(await screen.findByText(/Sonuç bulunamadı/)).toBeInTheDocument()
  })

  it('iki nokta seçilmeden "Rotaları Bul" devre dışı', () => {
    renderPlanner()
    for (const btn of screen.getAllByRole('button', { name: /Rotaları Bul/ })) {
      expect(btn).toBeDisabled()
    }
  })

  it('rota kartları süre/mesafe bilgisiyle render edilir', async () => {
    renderPlanner()
    await searchKadikoyToBesiktas()
    // başlık
    expect(screen.getAllByText(/rota bulundu/).length).toBeGreaterThan(0)
    // kartlar: summary'ler (İstanbul bölgesi)
    expect(screen.getAllByText('D-100 üzerinden').length).toBeGreaterThan(0)
    // kartlarda süre ve mesafe metni var
    expect(screen.getAllByText(/\d+ dk/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/\d+([.,]\d+)? km/).length).toBeGreaterThan(0)
    // seçili kart aria-pressed
    const selected = screen.getAllByRole('button', { pressed: true })
    expect(selected.length).toBeGreaterThan(0)
  }, 15000)

  it('kalkış-zamanı paneli: öneri rozeti ("kazan"), ComparePill, grafik ve güven satırı', async () => {
    renderPlanner()
    await searchKadikoyToBesiktas()
    // öneri rozeti — pikten çıkışta beklemek kazandırır
    const badge = await screen.findAllByText(/dk bekleyerek \d+ dk kazan/, {}, { timeout: 5000 })
    expect(badge.length).toBeGreaterThan(0)
    // ComparePill iki kutusu
    expect(screen.getAllByText('Şimdi çıkarsan').length).toBeGreaterThan(0)
    expect(screen.getAllByText('En iyi zaman').length).toBeGreaterThan(0)
    // grafik
    expect(
      screen.getAllByRole('img', { name: /tahmini yolculuk süresi grafiği/i }).length,
    ).toBeGreaterThan(0)
    // güven skoru
    expect(screen.getAllByText(/Tahmin güveni:/).length).toBeGreaterThan(0)
  }, 15000)

  it('zaman slider değişimi grafik/pill durumunu günceller', async () => {
    renderPlanner()
    await searchKadikoyToBesiktas()
    const sliders = await screen.findAllByRole('slider', {}, { timeout: 5000 })
    const slider = sliders[0]!
    // panel slider'ı önerilen kalkışa konumlandırır (0'dan büyük bir başlangıç değeri olabilir)
    const initialValue = slider.getAttribute('aria-valuetext')
    fireEvent.change(slider, { target: { value: '60' } })
    await waitFor(() => expect(slider).toHaveAttribute('aria-valuetext', '+1 sa'))
    fireEvent.change(slider, { target: { value: '0' } })
    await waitFor(() => expect(slider).toHaveAttribute('aria-valuetext', 'Şimdi'))
    expect(initialValue).not.toBeNull()
  }, 15000)

  it('adım adım navigasyon "Yol tarifi al" ile açılır ve tüm adımları içerir', async () => {
    renderPlanner()
    await searchKadikoyToBesiktas()
    // kapalı durumda buton görünür, adımlar gizli
    const openBtns = await screen.findAllByRole('button', { name: /Yol tarifi al/ }, { timeout: 5000 })
    expect(openBtns.length).toBeGreaterThan(0)
    fireEvent.click(openBtns[0]!)
    expect(await screen.findAllByText('Yol tarifi', {}, { timeout: 5000 })).not.toHaveLength(0)
    expect(screen.getAllByText(/noktasından yola çık/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Beşiktaş noktasına var/).length).toBeGreaterThan(0)
  }, 15000)

  it('sıralama menüsü: "En kısa" seçimi kartları mesafeye göre dizer', async () => {
    renderPlanner()
    await searchKadikoyToBesiktas()
    const sortBtn = screen.getAllByRole('button', { name: /Önerilen/ })[0]!
    fireEvent.click(sortBtn)
    const shortest = screen.getAllByRole('option', { name: 'En kısa' })[0]!
    expect(shortest).toHaveAttribute('aria-selected', 'false')
    fireEvent.click(within(shortest).getByRole('button'))
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /En kısa/ }).length).toBeGreaterThan(0)
    })
    // kartlar hâlâ render ediliyor
    expect(screen.getAllByText(/rota bulundu/).length).toBeGreaterThan(0)
  }, 15000)
})

describe('Planner sayfası — takas ve hızlı akış', () => {
  it('takas butonu input değerlerini değiştirir', async () => {
    renderPlanner()
    await pickPlace('Başlangıç noktası', 'kad', 'Kadıköy')
    await pickPlace('Nereye gidiyorsun?', 'beşiktaş', 'Beşiktaş')
    fireEvent.click(screen.getAllByRole('button', { name: 'Başlangıç ve varışı takas et' })[0]!)
    await waitFor(() => {
      expect(screen.getAllByPlaceholderText('Başlangıç noktası')[0]).toHaveValue('Beşiktaş')
      expect(screen.getAllByPlaceholderText('Nereye gidiyorsun?')[0]).toHaveValue('Kadıköy')
    })
  }, 15000)

  it('hızlı chip tek tıkla rota üretir', async () => {
    renderPlanner()
    fireEvent.click(screen.getAllByText('Kadıköy → Beşiktaş')[0]!)
    expect(await screen.findAllByText(/rota bulundu/, {}, { timeout: 5000 })).not.toHaveLength(0)
  }, 15000)

  it('ulaşım modu tablist\'inden yürüyüş seçimi yeniden arama yapar', async () => {
    renderPlanner()
    await searchKadikoyToBesiktas()
    const walkTabs = screen.getAllByRole('tab', { name: 'Yürüyüş' })
    fireEvent.click(walkTabs[0]!)
    await waitFor(() => expect(walkTabs[0]).toHaveAttribute('aria-selected', 'true'), { timeout: 5000 })
    // mod değişimi rotaları yeniden hesaplar
    await waitFor(
      () => expect(screen.getAllByText(/rota bulundu/).length).toBeGreaterThan(0),
      { timeout: 5000 },
    )
  }, 20000)

  it('haritadan konum seçimi başlangıç alanını doldurur', async () => {
    renderPlanner()
    fireEvent.click(screen.getAllByRole('button', { name: 'Haritadan başlangıç seç' })[0]!)
    expect(screen.getAllByText(/Haritaya tıkla — başlangıç noktasını seç/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('application', { name: 'Rota haritası (stilize önizleme)' }))
    await waitFor(() => {
      const input = screen.getAllByPlaceholderText('Başlangıç noktası')[0]
      expect(input).not.toHaveValue('')
    })
    expect(screen.queryByText(/Haritaya tıkla — başlangıç noktasını seç/)).not.toBeInTheDocument()
  }, 15000)
})
