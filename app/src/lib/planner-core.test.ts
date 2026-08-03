import { describe, expect, it } from 'vitest'
import { decodePolyline, encodePolyline, haversineMeters } from '@/lib/geo'
import { formatDistance, formatDuration, formatOffset } from '@/lib/format'
import {
  findBestDeparture,
  forecastDurations,
  isStableForecast,
  trafficProfile,
} from '@/lib/predict/trafficModel'
import { initialPlannerState, plannerReducer } from '@/lib/plannerReducer'
import type { DepartureForecast, Place, RouteAlternative } from '@/lib/types'

const f = (time: string, sec: number): DepartureForecast => ({
  time,
  predictedDurationSec: sec,
  isRecommended: false,
})

describe('format', () => {
  it('süre formatlama', () => {
    expect(formatDuration(35 * 60)).toBe('35 dk')
    expect(formatDuration(0)).toBe('0 dk')
    expect(formatDuration(65 * 60)).toBe('1 sa 5 dk')
    expect(formatDuration(120 * 60)).toBe('2 sa')
  })
  it('mesafe formatlama (virgüllü)', () => {
    expect(formatDistance(14200)).toBe('14,2 km')
    expect(formatDistance(850)).toBe('850 m')
  })
  it('offset etiketleri', () => {
    expect(formatOffset(0)).toBe('Şimdi')
    expect(formatOffset(30)).toBe('+30 dk')
    expect(formatOffset(120)).toBe('+2 sa')
  })
})

describe('geo', () => {
  it('haversine bilinen mesafe (Kadıköy-Beşiktaş ~6-8 km kuş uçuşu)', () => {
    const d = haversineMeters({ lat: 40.9903, lng: 29.0244 }, { lat: 41.0422, lng: 29.0067 })
    expect(d).toBeGreaterThan(5000)
    expect(d).toBeLessThan(8000)
  })
  it('polyline encode/decode gidiş-dönüş', () => {
    const pts = [
      { lat: 41.0, lng: 29.0 },
      { lat: 41.01, lng: 29.005 },
      { lat: 41.02, lng: 28.998 },
    ]
    const decoded = decodePolyline(encodePolyline(pts))
    expect(decoded).toHaveLength(3)
    decoded.forEach((p, i) => {
      expect(p.lat).toBeCloseTo(pts[i]!.lat, 4)
      expect(p.lng).toBeCloseTo(pts[i]!.lng, 4)
    })
  })
})

describe('trafficModel', () => {
  it('hafta içi akşam piki gece yarısından yoğun', () => {
    const evening = new Date('2025-06-17T18:15:00') // Salı
    const night = new Date('2025-06-17T03:00:00')
    expect(trafficProfile(evening)).toBeGreaterThan(trafficProfile(night))
  })
  it('hafta sonu piki hafta içinden düşük', () => {
    const weekday = new Date('2025-06-17T18:15:00') // Salı
    const weekend = new Date('2025-06-21T18:15:00') // Cumartesi
    expect(trafficProfile(weekend)).toBeLessThan(trafficProfile(weekday))
  })
  it('profil her zaman 0..1 aralığında', () => {
    for (let h = 0; h < 24; h++) {
      const p = trafficProfile(new Date(2025, 5, 17, h, 30))
      expect(p).toBeGreaterThanOrEqual(0)
      expect(p).toBeLessThanOrEqual(1)
    }
  })
  it('forecastDurations adım/ufuk sayısı ve sıralı zamanlar (gece yarısı geçişi dahil)', () => {
    const now = new Date('2025-06-17T23:30:00')
    const list = forecastDurations(2100, 600, now, 120, 5)
    expect(list).toHaveLength(25)
    for (let i = 1; i < list.length; i++) {
      expect(new Date(list[i]!.time).getTime()).toBeGreaterThan(new Date(list[i - 1]!.time).getTime())
    }
    // ISO'lar gece yarısını geçer — parse edilebilir olmalı
    expect(Number.isNaN(new Date(list[24]!.time).getTime())).toBe(false)
  })
  it('sıfır gecikme → düz (stabil) seri', () => {
    const list = forecastDurations(1800, 0, new Date('2025-06-17T12:00:00'), 60, 5)
    expect(isStableForecast(list)).toBe(true)
  })
  it('findBestDeparture kazanç hesabı (35 → 28 = 7 dk)', () => {
    const rec = findBestDeparture([
      f('2025-06-17T18:00:00+03:00', 35 * 60),
      f('2025-06-17T18:30:00+03:00', 28 * 60),
      f('2025-06-17T19:00:00+03:00', 31 * 60),
    ])
    expect(rec.best.predictedDurationSec).toBe(28 * 60)
    expect(rec.savingSec).toBe(7 * 60)
    expect(rec.best.isRecommended).toBe(true)
    expect(rec.now.predictedDurationSec).toBe(35 * 60)
  })
  it('eşit sürelerde en erken kalkış kazanır, kazanç 0', () => {
    const rec = findBestDeparture([f('t0', 600), f('t1', 600), f('t2', 600)])
    expect(rec.best.time).toBe('t0')
    expect(rec.savingSec).toBe(0)
  })
  it('en iyi zaman "şimdi"den kötü olamaz (negatif kazanç yok)', () => {
    const rec = findBestDeparture([f('t0', 500), f('t1', 900)])
    expect(rec.savingSec).toBe(0)
    expect(rec.best.time).toBe('t0')
  })
  it('boş seri hata fırlatır', () => {
    expect(() => findBestDeparture([])).toThrow()
  })
})

describe('plannerReducer', () => {
  const place = (id: string): Place => ({
    id,
    name: id,
    address: '',
    latLng: { lat: 41, lng: 29 },
    kind: 'address',
  })
  const route = (id: string): RouteAlternative => ({
    id,
    summary: id,
    durationSec: 1800,
    distanceM: 10000,
    trafficDelaySec: 300,
    polyline: '',
    steps: [],
    hasTolls: false,
  })

  it('idle → locations-set → routes-loading → routes-ready → forecast-ready', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    expect(s.status).toBe('idle')
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    expect(s.status).toBe('locations-set')
    s = plannerReducer(s, { type: 'search-start' })
    expect(s.status).toBe('routes-loading')
    s = plannerReducer(s, { type: 'search-success', routes: [route('r0'), route('r1')], updatedAt: 1 })
    expect(s.status).toBe('routes-ready')
    expect(s.selectedRouteId).toBe('r0')
    s = plannerReducer(s, { type: 'forecast-success', routeId: 'r0', forecasts: [f('t0', 600)] })
    expect(s.status).toBe('forecast-ready')
  })
  it('rota seçimi başka rotanın forecastını geçersiz kılar', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-success', routes: [route('r0'), route('r1')], updatedAt: 1 })
    s = plannerReducer(s, { type: 'forecast-success', routeId: 'r0', forecasts: [f('t0', 600)] })
    s = plannerReducer(s, { type: 'select-route', routeId: 'r1' })
    expect(s.status).toBe('routes-ready')
    expect(s.forecasts).toHaveLength(0)
    // olmayan rota seçilemez
    expect(plannerReducer(s, { type: 'select-route', routeId: 'nope' })).toBe(s)
  })
  it('yer değişince sonuçlar sıfırlanır', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-success', routes: [route('r0')], updatedAt: 1 })
    s = plannerReducer(s, { type: 'set-origin', place: place('c') })
    expect(s.status).toBe('locations-set')
    expect(s.routes).toHaveLength(0)
  })
  it('search-failure error durumu', () => {
    let s = plannerReducer(initialPlannerState, { type: 'set-origin', place: place('a') })
    s = plannerReducer(s, { type: 'set-destination', place: place('b') })
    s = plannerReducer(s, { type: 'search-start' })
    s = plannerReducer(s, { type: 'search-failure', message: 'x' })
    expect(s.status).toBe('error')
    expect(s.error).toBe('x')
  })
})
