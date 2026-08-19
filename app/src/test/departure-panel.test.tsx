import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import DeparturePanel from '@/components/planner/DeparturePanel'
import { dateToDateInput } from '@/lib/predict/trafficModel'
import type { DepartureForecast } from '@/lib/types'

const planned = new Date(2025, 5, 18, 7, 45)

function forecastsAround(anchor: Date): DepartureForecast[] {
  return Array.from({ length: 25 }, (_, i) => {
    const t = new Date(anchor.getTime() - 180 * 60_000 + i * 15 * 60_000)
    return { time: t.toISOString(), predictedDurationSec: 1800 + i * 12, isRecommended: false }
  })
}

function nextSaturday(from = new Date()): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1, 7, 45)
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1)
  return d
}

const baseProps = {
  forecasts: forecastsAround(planned),
  stepMin: 15,
  horizonMin: 180,
  plannedDeparture: planned,
}

describe('DeparturePanel — tarih ve saat', () => {
  it('planlanan çıkış tarih ve saatini inputta gösterir (yeniden mount sonrası da)', () => {
    const props = { ...baseProps, onPlannedDepartureChange: vi.fn() }
    const { unmount } = render(<DeparturePanel {...props} />)
    expect(screen.getByLabelText(/Planladığın çıkış saati/)).toHaveValue('07:45')
    expect(screen.getByLabelText('Çıkış tarihi')).toHaveValue('2025-06-18')
    expect(screen.getByText('Çarşamba')).toBeInTheDocument()
    unmount()
    render(<DeparturePanel {...props} />)
    expect(screen.getByLabelText(/Planladığın çıkış saati/)).toHaveValue('07:45')
    expect(screen.getByLabelText('Çıkış tarihi')).toHaveValue('2025-06-18')
  })

  it('tarih değişince API çağrılmaz; Uygula aynı saati koruyarak planı günceller', () => {
    const onPlannedDepartureChange = vi.fn()
    render(<DeparturePanel {...baseProps} onPlannedDepartureChange={onPlannedDepartureChange} />)
    const sat = nextSaturday()
    fireEvent.change(screen.getByLabelText('Çıkış tarihi'), {
      target: { value: dateToDateInput(sat) },
    })
    expect(onPlannedDepartureChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Planlanan çıkışı uygula' }))
    expect(onPlannedDepartureChange).toHaveBeenCalledTimes(1)
    const next = onPlannedDepartureChange.mock.calls[0]![0] as Date
    expect(next.getDay()).toBe(6)
    expect(next.getHours()).toBe(7)
    expect(next.getMinutes()).toBe(45)
  })

  it('geçmiş tarihi yok sayar', () => {
    const onPlannedDepartureChange = vi.fn()
    render(<DeparturePanel {...baseProps} onPlannedDepartureChange={onPlannedDepartureChange} />)
    fireEvent.change(screen.getByLabelText('Çıkış tarihi'), { target: { value: '2020-01-20' } })
    expect(onPlannedDepartureChange).not.toHaveBeenCalled()
  })

  it('tarih seçicinin min değeri bugündür', () => {
    render(<DeparturePanel {...baseProps} onPlannedDepartureChange={vi.fn()} />)
    expect(screen.getByLabelText('Çıkış tarihi')).toHaveAttribute('min', dateToDateInput(new Date()))
  })

  it('önümüzdeki 7 gün çiplerini sunar', () => {
    render(<DeparturePanel {...baseProps} onPlannedDepartureChange={vi.fn()} />)
    const group = screen.getByRole('group', { name: 'Çıkış günü' })
    expect(within(group).getAllByRole('button')).toHaveLength(7)
  })

  it('saat ve gün seçimi API çağırmaz; yalnızca Uygula tetikler', () => {
    const onPlannedDepartureChange = vi.fn()
    render(<DeparturePanel {...baseProps} onPlannedDepartureChange={onPlannedDepartureChange} />)
    fireEvent.change(screen.getByLabelText(/Planladığın çıkış saati/), { target: { value: '18:30' } })
    expect(onPlannedDepartureChange).not.toHaveBeenCalled()
    const group = screen.getByRole('group', { name: 'Çıkış günü' })
    fireEvent.click(within(group).getAllByRole('button')[1]!)
    expect(onPlannedDepartureChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Planlanan çıkışı uygula' }))
    expect(onPlannedDepartureChange).toHaveBeenCalledTimes(1)
    const next = onPlannedDepartureChange.mock.calls[0]![0] as Date
    expect(next.getHours()).toBe(18)
    expect(next.getMinutes()).toBe(30)
  })
})
