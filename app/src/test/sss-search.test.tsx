import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '@/App'

const renderSss = () =>
  render(
    <MemoryRouter initialEntries={['/sss']}>
      <App />
    </MemoryRouter>,
  )

describe('/sss arama — integration', () => {
  it('kelime yazınca sonuçlar canlı filtrelenir ve sayaç güncellenir', async () => {
    renderSss()
    const box = screen.getByRole('searchbox', { name: 'Soruda ara' })
    fireEvent.change(box, { target: { value: 'kota' } })
    // debounce 200ms sonrası filtre uygulanır
    expect(await screen.findByRole('button', { name: /Kota aşımı nasıl önlenir/ })).toBeInTheDocument()
    expect(screen.getByText('2 soru bulundu')).toBeInTheDocument()
    // alakasız sorular listeden düşer (arama soru+cevap içeriğinde çalışır)
    expect(screen.queryByRole('button', { name: /Toplu taşıma destekleniyor mu/ })).not.toBeInTheDocument()
  })

  it('büyük/küçük harf ve Türkçe karakter duyarsız arama', async () => {
    renderSss()
    const box = screen.getByRole('searchbox', { name: 'Soruda ara' })
    fireEvent.change(box, { target: { value: 'TAHMİN' } })
    expect(
      await screen.findByRole('button', { name: /Tahmin ne kadar güvenilir/ }),
    ).toBeInTheDocument()
  })

  it('eşleşme yoksa boş durum mesajı ve temizleme sonrası liste geri gelir', async () => {
    renderSss()
    const box = screen.getByRole('searchbox', { name: 'Soruda ara' })
    fireEvent.change(box, { target: { value: 'xyzzy-plugh' } })
    expect(await screen.findByText('Sonuç yok — farklı bir kelime dene')).toBeInTheDocument()
    // aramayı sil → tam liste geri döner
    fireEvent.change(box, { target: { value: '' } })
    expect(await screen.findByRole('button', { name: /Ücretli mi/ })).toBeInTheDocument()
    expect(screen.queryByText('Sonuç yok — farklı bir kelime dene')).not.toBeInTheDocument()
  })

  it('filtre uygulanmışken accordion açma çalışır', async () => {
    renderSss()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Soruda ara' }), {
      target: { value: 'kota' },
    })
    const trigger = await screen.findByRole('button', { name: /Kota aşımı nasıl önlenir/ })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })
})
