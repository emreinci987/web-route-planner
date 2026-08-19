import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import MapView from '@/components/planner/MapView'

vi.mock('@/lib/routing/RoutingService', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/routing/RoutingService')>()
  return { ...mod, hasGoogleMapsKey: true, GOOGLE_MAPS_SATELLITE_MAP_ID: 'sat-id' }
})

vi.mock('@/components/planner/GoogleMapView', () => ({
  default: (props: { colorScheme?: string }) => (
    <div data-testid="google-map" data-color-scheme={props.colorScheme ?? ''} />
  ),
}))

const mapViewProps = {
  origin: null,
  destination: null,
  routes: [],
  selectedRouteId: null,
  hoveredRouteId: null,
  onSelectRoute: () => {},
  onHoverRoute: () => {},
  focusPoint: null,
  loading: false,
}

describe('Harita renk teması (Google Maps colorScheme)', () => {
  it('koyu temayı varsayılan seçer ve Google haritasına DARK geçirir', () => {
    render(<MapView {...mapViewProps} />)
    const group = screen.getByRole('radiogroup', { name: 'Harita renk teması' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Koyu' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('google-map')).toHaveAttribute('data-color-scheme', 'DARK')
  })

  it('Açık seçilince Google haritasına LIGHT geçirir', () => {
    render(<MapView {...mapViewProps} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Açık' }))
    expect(screen.getByRole('radio', { name: 'Açık' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('google-map')).toHaveAttribute('data-color-scheme', 'LIGHT')
  })

  it('Sistem seçilince Google haritasına FOLLOW_SYSTEM geçirir', () => {
    render(<MapView {...mapViewProps} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Sistem' }))
    expect(screen.getByRole('radio', { name: 'Sistem' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByTestId('google-map')).toHaveAttribute('data-color-scheme', 'FOLLOW_SYSTEM')
  })
})
