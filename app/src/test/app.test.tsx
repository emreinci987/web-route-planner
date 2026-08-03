import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '@/App'

describe('YolZeka scaffold', () => {
  it('ana sayfa hero başlığını render eder', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    // Not: SplitText jsdom'da karakter sırasını animasyon sırasında karıştırabilir;
    // bu yüzden split edilmeyen sabit kelimeyi doğruluyoruz.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/belirle/)
  })

  it('navbar tüm route linklerini içerir', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    for (const label of ['Planlayıcı', 'Nasıl Çalışır', 'SSS', 'Hakkında']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('sss route gerçek sayfayı render eder', () => {
    render(
      <MemoryRouter initialEntries={['/sss']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Cevaplar\s*burada/)
  })
})
