import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import MapSearchBox from '@/components/planner/MapSearchBox'
import type { Place } from '@/lib/types'

const kadikoy: Place = {
  id: 'ist-kadikoy',
  name: 'Kadıköy',
  address: 'Caferağa, Kadıköy/İstanbul',
  latLng: { lat: 40.9903, lng: 29.0244 },
  kind: 'neighborhood',
}

describe('MapSearchBox', () => {
  it('koordinat girilince haritayı o noktaya götürür', () => {
    const onGoTo = vi.fn()
    render(<MapSearchBox onGoTo={onGoTo} autocomplete={async () => []} />)
    const input = screen.getByRole('searchbox', { name: 'Haritada konuma git' })
    fireEvent.change(input, { target: { value: '41.0369, 28.985' } })
    fireEvent.submit(input.closest('form')!)
    expect(onGoTo).toHaveBeenCalledWith({ lat: 41.0369, lng: 28.985 })
  })

  it('yer adı seçilince yerin koordinatına gider', async () => {
    const onGoTo = vi.fn()
    render(<MapSearchBox onGoTo={onGoTo} autocomplete={async () => [kadikoy]} />)
    const input = screen.getByRole('searchbox', { name: 'Haritada konuma git' })
    fireEvent.change(input, { target: { value: 'kad' } })
    const option = await screen.findByRole('option', { name: /Kadıköy/ })
    fireEvent.click(option.querySelector('button')!)
    await waitFor(() => expect(onGoTo).toHaveBeenCalledWith({ lat: 40.9903, lng: 29.0244 }))
  })
})
