import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import Planner from '@/pages/Planner'

describe('Planner sayfası (smoke)', () => {
  it('app-shell, form ve boş durum render edilir', () => {
    render(
      <MemoryRouter initialEntries={['/planla']}>
        <Planner />
      </MemoryRouter>,
    )
    // iki panel (desktop aside + mobil sheet) render edildiği için çoklu sorgu
    expect(screen.getAllByPlaceholderText('Başlangıç noktası').length).toBeGreaterThan(0)
    expect(screen.getAllByPlaceholderText('Nereye gidiyorsun?').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rotaları Bul').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Nereden nereye?').length).toBeGreaterThan(0)
    // hızlı deneme chip'leri
    expect(screen.getAllByText('Kadıköy → Beşiktaş').length).toBeGreaterThan(0)
    // mock harita rozeti (API anahtarı yok)
    expect(screen.getAllByText(/Önizleme haritası/).length).toBeGreaterThan(0)
  })
})
