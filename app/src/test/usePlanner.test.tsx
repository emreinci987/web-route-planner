import { describe, expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { FORECAST_HORIZON_MIN, FORECAST_STEP_MIN, PLANNED_WINDOW_AFTER_MIN, PLANNED_WINDOW_BEFORE_MIN, PLANNED_WINDOW_STEP_MIN, usePlanner } from '@/hooks/usePlanner'
import { MockRoutingService } from '@/lib/routing/MockRoutingService'
import type { Place } from '@/lib/types'

// 2025-06-17 Salı 08:00 — sabah piki; ilerleyen saatlerde trafik düşer → öneri + kazanç beklenir
const PEAK = new Date(2025, 5, 17, 8, 0)

const makeService = () => new MockRoutingService({ now: () => PEAK, latencyMs: 0 })

const kadikoy: Place = {
  id: 'ist-kadikoy',
  name: 'Kadıköy',
  address: 'Caferağa, Kadıköy/İstanbul',
  latLng: { lat: 40.9903, lng: 29.0244 },
  kind: 'neighborhood',
}
const besiktas: Place = {
  id: 'ist-besiktas',
  name: 'Beşiktaş',
  address: 'Sinanpaşa, Beşiktaş/İstanbul',
  latLng: { lat: 41.0422, lng: 29.0067 },
  kind: 'neighborhood',
}
const kizilay: Place = {
  id: 'ank-kizilay',
  name: 'Kızılay',
  address: 'Kızılay, Çankaya/Ankara',
  latLng: { lat: 39.9208, lng: 32.8541 },
  kind: 'neighborhood',
}

const setup = () => renderHook(() => usePlanner({ service: makeService() }))

describe('usePlanner — ana akış', () => {
  it('iki yer seç → search → rotalar yüklenir → forecast hazır (öneri işaretli)', async () => {
    const { result } = setup()
    expect(result.current.state.status).toBe('idle')

    act(() => result.current.setOrigin(kadikoy))
    expect(result.current.state.status).toBe('idle')
    act(() => result.current.setDestination(kizilay))
    expect(result.current.state.status).toBe('locations-set')

    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))

    const { state } = result.current
    expect(state.routes.length).toBe(3)
    expect(state.selectedRouteId).toBe('route-0')
    expect(state.forecasts.length).toBe(FORECAST_HORIZON_MIN / FORECAST_STEP_MIN + 1)
    expect(state.forecastRouteId).toBe('route-0')
    // pikte ileride trafik düşer → en az bir önerilen kalkış işaretli
    expect(state.forecasts.some((f) => f.isRecommended)).toBe(true)
    expect(state.error).toBeNull()
    expect(state.updatedAt).not.toBeNull()
  })

  it('search(places) kısayolu reducer state güncellemesini beklemeden arar', async () => {
    const { result } = setup()
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(besiktas)
    })
    // state henüz locations-set olsa bile argümanla arama (chip akışı)
    await act(async () => {
      await result.current.search({ origin: kadikoy, destination: besiktas })
    })
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))
    expect(result.current.state.routes.length).toBeGreaterThanOrEqual(2)
  })

  it('noktalar eksikken search no-op', async () => {
    const { result } = setup()
    await act(async () => {
      await result.current.search()
    })
    expect(result.current.state.status).toBe('idle')
    expect(result.current.state.routes).toEqual([])
  })
})

describe('usePlanner — takas ve rota seçimi', () => {
  it('swap-locations noktaları takas eder ve sonuçları sıfırlar', async () => {
    const { result } = setup()
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(besiktas)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))

    act(() => result.current.swapLocations())
    const { state } = result.current
    expect(state.origin?.id).toBe('ist-besiktas')
    expect(state.destination?.id).toBe('ist-kadikoy')
    expect(state.status).toBe('locations-set')
    expect(state.routes).toEqual([])
    expect(state.forecasts).toEqual([])
  })

  it('başka rota seçimi forecastı yeniden hesaplar', async () => {
    const { result } = setup()
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(kizilay)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))
    expect(result.current.state.forecastRouteId).toBe('route-0')

    act(() => result.current.selectRoute('route-1'))
    // seçim anında eski forecast düşer
    expect(result.current.state.selectedRouteId).toBe('route-1')
    await waitFor(() => expect(result.current.state.forecastRouteId).toBe('route-1'))
    expect(result.current.state.status).toBe('forecast-ready')
    expect(result.current.state.forecasts.length).toBeGreaterThan(1)
  })

  it('mod değişimi otomatik yeniden arama yapar (yürüme → trafik gecikmesi 0)', async () => {
    const { result } = setup()
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(besiktas)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))

    act(() => result.current.setTravelMode('walk'))
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))
    expect(result.current.state.travelMode).toBe('walk')
    expect(result.current.state.routes[0]!.trafficDelaySec).toBe(0)
    expect(result.current.state.routes[0]!.durationSec).toBeGreaterThan(3000)
  })
})

describe('usePlanner — planlanan çıkış saati', () => {
  it('saat değişince rotalar o anın trafiğiyle yeniden hesaplanır', async () => {
    class SpyService extends MockRoutingService {
      lastDeparture: Date | undefined
      computeCalls = 0
      constructor() {
        super({ now: () => PEAK, latencyMs: 0 })
      }
      override async computeRoutes(
        origin: Place,
        destination: Place,
        options: import('@/lib/routing/RoutingService').ComputeRoutesOptions,
      ) {
        this.computeCalls += 1
        this.lastDeparture = options.departureTime
        return super.computeRoutes(origin, destination, options)
      }
    }
    const spy = new SpyService()
    const { result } = renderHook(() => usePlanner({ service: spy }))
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(besiktas)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))
    expect(spy.computeCalls).toBe(1)
    expect(spy.lastDeparture).toBeUndefined()

    const evening = new Date(2025, 5, 17, 18, 15)
    await act(async () => {
      result.current.setPlannedDeparture(evening)
    })
    await waitFor(() => expect(spy.computeCalls).toBe(2))
    expect(spy.lastDeparture?.toISOString()).toBe(evening.toISOString())
    await waitFor(() => expect(result.current.state.status).toBe('forecast-ready'))
    expect(result.current.state.routes[0]!.durationSec).toBeGreaterThan(0)
    expect(result.current.state.forecasts.length).toBe(
      (PLANNED_WINDOW_BEFORE_MIN + PLANNED_WINDOW_AFTER_MIN) / PLANNED_WINDOW_STEP_MIN + 1,
    )
  })
})

describe('usePlanner — hata yayılımı', () => {
  it('aynı nokta (~50m altı) ROUTE_NOT_FOUND → kullanıcı dostu mesaj', async () => {
    const { result } = setup()
    const nextDoor: Place = { ...kadikoy, id: 'next', latLng: { lat: 40.99031, lng: 29.02441 } }
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(nextDoor)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('error'))
    expect(result.current.state.error).toBe('Bu iki nokta arasında rota hesaplanamadı. Farklı bir ulaşım modu dene.')
  })

  it('bilinmeyen servis hatası genel mesaja çevrilir ve dismiss edilebilir', async () => {
    const failing = makeService()
    failing.computeRoutes = async () => {
      throw new Error('network down')
    }
    const { result } = renderHook(() => usePlanner({ service: failing }))
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(besiktas)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.status).toBe('error'))
    expect(result.current.state.error).toBe('Harita servisine ulaşılamadı. Tekrar dene.')
    act(() => result.current.dismissError())
    expect(result.current.state.error).toBeNull()
  })

  it('forecast hatası rotaları korur, toast mesajı set eder', async () => {
    const flaky = makeService()
    flaky.computeDepartureForecast = async () => {
      throw new Error('ROUTE_NOT_FOUND')
    }
    const { result } = renderHook(() => usePlanner({ service: flaky }))
    act(() => {
      result.current.setOrigin(kadikoy)
      result.current.setDestination(besiktas)
    })
    await act(async () => {
      await result.current.search()
    })
    await waitFor(() => expect(result.current.state.error).not.toBeNull())
    expect(result.current.state.status).toBe('routes-ready')
    expect(result.current.state.routes.length).toBeGreaterThan(0)
    // ROUTE_NOT_FOUND mesajı forecast yolunda da aynı metne çevrilir
    expect(result.current.state.error).toContain('rota hesaplanamadı')
  })
})
