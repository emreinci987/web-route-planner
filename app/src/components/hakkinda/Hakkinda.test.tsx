import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Hakkinda from '@/pages/Hakkinda'

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/hakkinda']}>
      <Hakkinda />
    </MemoryRouter>,
  )
}

describe('Hakkında sayfası', () => {
  it('hikâye hero başlığını render eder', () => {
    renderPage()
    // Not: SplitText jsdom'da boşlukları yutabilir; split edilmeyen kelimeleri doğruluyoruz.
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent(/kaybedilen/)
    expect(h1).toHaveTextContent(/zamanı/)
    expect(h1).toHaveTextContent(/alıyoruz/)
  })

  it('yol haritası timeline semantik liste olarak 4 madde içerir', () => {
    renderPage()
    const list = screen.getByRole('list')
    expect(list.tagName).toBe('OL')
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    for (const status of ['Yayında', 'Geliştiriliyor', 'Planlandı']) {
      expect(screen.getAllByText(status).length).toBeGreaterThan(0)
    }
  })

  it('manifesto alıntısı ve imzası görünür', () => {
    const { container } = renderPage()
    // SplitText kelimeleri ayrı elementlere böler; blockquote'un toplam metnini sınarız.
    const quote = container.querySelector('blockquote')
    expect(quote).not.toBeNull()
    expect(quote?.textContent).toMatch(/doğru/)
    expect(quote?.textContent).toMatch(/zamanda/)
    expect(quote?.textContent).toMatch(/rotadır/)
    expect(screen.getByText('— YolZeka Ekibi')).toBeInTheDocument()
  })

  it('iletişim mailto bağlantısı ve CTA linkleri doğru', () => {
    renderPage()
    const mail = screen.getByRole('link', { name: 'merhaba@yolzeka.app' })
    expect(mail).toHaveAttribute('href', 'mailto:merhaba@yolzeka.app')
    expect(screen.getByRole('link', { name: /Rota Planla/ })).toHaveAttribute('href', '/planla')
    expect(screen.getByRole('link', { name: /SSS & API Rehberi/ })).toHaveAttribute(
      'href',
      '/sss',
    )
  })
})
