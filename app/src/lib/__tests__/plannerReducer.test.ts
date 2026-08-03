import { describe, expect, it } from 'vitest'
import { initialPlannerState, plannerReducer, type PlannerAction } from '@/lib/plannerReducer'
import type { DepartureForecast, Place, PlannerState, RouteAlternative } from '@/lib/types'

const place = (id: string): Place => ({
  id,
  name: id,
  address: `${id} adresi`,
  latLng: { lat: 41, lng: 29 },
  kind: 'address',
})

const route = (id: string, durationSec = 1800): RouteAlternative => ({
  id,
  summary: id,
  durationSec,
  distanceM: 10000,
  trafficDelaySec: 300,
  polyline: '',
  steps: [],
  hasTolls: false,
})

const fc = (time: string, sec: number): DepartureForecast => ({
  time,
  predictedDurationSec: sec,
  isRecommended: false,
})

/** locations-set → routes-ready durumuna hızlıca getirir */
function readyState(): PlannerState {
  let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
  s = plannerReducer(s, { type: 'set-destination', place: place('b') })
  s = plannerReducer(s, { type: 'search-start' })
  s = plannerReducer(s, { type: 'search-success', routes: [route('r0'), route('r1')], updatedAt: 42 })
  return s
}

describe('plannerReducer — ana akış geçişleri', () => {
  it('idle → locations-set → routes-loading → routes-ready → forecast-ready', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    expect(s.status).toBe('idle') // tek nokta yetmez
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    expect(s.status).toBe('locations-set')
    s = plannerReducer(s, { type: 'search-start' })
    expect(s.status).toBe('routes-loading')
    s = plannerReducer(s, { type: 'search-success', routes: [route('r0'), route('r1')], updatedAt: 42 })
    expect(s.status).toBe('routes-ready')
    expect(s.selectedRouteId).toBe('r0')
    expect(s.updatedAt).toBe(42)
    s = plannerReducer(s, { type: 'forecast-success', routeId: 'r0', forecasts: [fc('t0', 600)] })
    expect(s.status).toBe('forecast-ready')
    expect(s.forecastRouteId).toBe('r0')
  })

  it('initial state beklendiği gibi', () => {
    expect(initialPlannerState.status).toBe('idle')
    expect(initialPlannerState.travelMode).toBe('drive')
    expect(initialPlannerState.avoid).toEqual({ tolls: false, highways: false, ferries: false })
    expect(initialPlannerState.routes).toEqual([])
    expect(initialPlannerState.error).toBeNull()
  })
})

describe('plannerReducer — yer değişimi ve takas', () => {
  it('yer değişince rotalar/forecast/seçim sıfırlanır', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'forecast-success', routeId: 'r0', forecasts: [fc('t0', 600)] })
    s = plannerReducer(s, { type: 'set-destination', place: place('c') })
    expect(s.status).toBe('locations-set')
    expect(s.routes).toEqual([])
    expect(s.forecasts).toEqual([])
    expect(s.selectedRouteId).toBeNull()
    expect(s.forecastRouteId).toBeNull()
    expect(s.updatedAt).toBeNull()
  })

  it('swap-locations origin/destination değiştirir ve sonuçları sıfırlar', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'swap-locations' })
    expect(s.origin?.id).toBe('b')
    expect(s.destination?.id).toBe('a')
    expect(s.routes).toEqual([])
    expect(s.status).toBe('locations-set')
  })

  it('tek nokta silinince idle\'a döner', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    expect(s.status).toBe('locations-set')
    s = plannerReducer(s, { type: 'set-destination', place: null })
    expect(s.status).toBe('idle')
  })

  it('tek nokta varken swap: dolu taraf karşıya geçer', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'swap-locations' })
    expect(s.origin).toBeNull()
    expect(s.destination?.id).toBe('a')
    expect(s.status).toBe('idle')
  })
})

describe('plannerReducer — hata durumları', () => {
  it('search-failure: status error, sonuçlar temiz, mesaj dolu', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-failure', message: 'servis yok' })
    expect(s.status).toBe('error')
    expect(s.error).toBe('servis yok')
    expect(s.routes).toEqual([])
    expect(s.selectedRouteId).toBeNull()
  })

  it('forecast-failure: rotalar korunur, status routes-ready, error dolu', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'forecast-failure', message: 'tahmin patladı' })
    expect(s.status).toBe('routes-ready')
    expect(s.error).toBe('tahmin patladı')
    expect(s.routes).toHaveLength(2)
  })

  it('dismiss-error hatayı temizler, status korunur', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-failure', message: 'x' })
    s = plannerReducer(s, { type: 'dismiss-error' })
    expect(s.error).toBeNull()
    expect(s.status).toBe('error') // status'a dokunmaz
  })

  it('reset başlangıç durumuna döner', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'reset' })
    expect(s).toEqual(initialPlannerState)
  })

  it('yeni yer set edilince eski hata temizlenir', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-failure', message: 'x' })
    s = plannerReducer(s, { type: 'set-origin', place: place('c') })
    expect(s.error).toBeNull()
  })
})

describe('plannerReducer — geçersiz / sınır aksiyonlar', () => {
  it('iki nokta yokken search-start yok sayılır', () => {
    const s = plannerReducer(initialPlannerState, { type: 'search-start' })
    expect(s).toBe(initialPlannerState)
    const oneOnly = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    expect(plannerReducer(oneOnly, { type: 'search-start' })).toBe(oneOnly)
  })

  it('var olmayan rota seçimi yok sayılır', () => {
    const s = readyState()
    expect(plannerReducer(s, { type: 'select-route', routeId: 'yok' })).toBe(s)
  })

  it('aynı mod tekrar set edilirse state referansı korunur', () => {
    const s = readyState()
    expect(plannerReducer(s, { type: 'set-travel-mode', mode: 'drive' })).toBe(s)
  })

  it('bilinmeyen aksiyon state\'i aynen döner', () => {
    const s = readyState()
    const bogus = { type: 'bunu-kimse-gondermez' } as unknown as PlannerAction
    expect(plannerReducer(s, bogus)).toBe(s)
  })

  it('set-travel-mode mod değişince sonuçları sıfırlar ama noktaları korur', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'set-travel-mode', mode: 'walk' })
    expect(s.travelMode).toBe('walk')
    expect(s.routes).toEqual([])
    expect(s.origin?.id).toBe('a')
    expect(s.destination?.id).toBe('b')
    expect(s.status).toBe('locations-set')
  })

  it('set-avoid kısmi güncelleme yapar, sonuçlara dokunmaz', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'set-avoid', avoid: { tolls: true } })
    expect(s.avoid).toEqual({ tolls: true, highways: false, ferries: false })
    expect(s.routes).toHaveLength(2)
    s = plannerReducer(s, { type: 'set-avoid', avoid: { ferries: true, tolls: false } })
    expect(s.avoid).toEqual({ tolls: false, highways: false, ferries: true })
  })

  it('aynı rotanın forecastı hâlâ geçerliyse select-route forecastı korur', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'forecast-success', routeId: 'r1', forecasts: [fc('t0', 500)] })
    expect(s.status).toBe('forecast-ready')
    s = plannerReducer(s, { type: 'select-route', routeId: 'r1' })
    expect(s.status).toBe('forecast-ready')
    expect(s.forecasts).toHaveLength(1)
  })

  it('başka rotaya geçince eski forecast düşer, status routes-ready\'ye döner', () => {
    let s = readyState()
    s = plannerReducer(s, { type: 'forecast-success', routeId: 'r0', forecasts: [fc('t0', 500)] })
    s = plannerReducer(s, { type: 'select-route', routeId: 'r1' })
    expect(s.selectedRouteId).toBe('r1')
    expect(s.status).toBe('routes-ready')
    expect(s.forecasts).toEqual([])
    expect(s.forecastRouteId).toBeNull()
  })

  it('boş rota listesiyle search-success: selectedRouteId null', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-success', routes: [], updatedAt: 1 })
    expect(s.status).toBe('routes-ready')
    expect(s.selectedRouteId).toBeNull()
  })
})
