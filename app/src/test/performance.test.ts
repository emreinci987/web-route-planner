import { describe, expect, it } from 'vitest'
import { formatDistance, formatDuration } from '@/lib/format'
import { haversineMeters, encodePolyline, syntheticPath } from '@/lib/geo'
import { forecastDurations, findBestDeparture } from '@/lib/predict/trafficModel'
import { MockRoutingService } from '@/lib/routing/MockRoutingService'
import { searchKnownPlaces } from '@/lib/routing/places'
import type { AvoidOptions, Place, RouteAlternative } from '@/lib/types'

/**
 * Performance smoke testleri — cömert eşikler (CI/jjsdom ortamı yavaş olabilir).
 * Amaç regresyon yakalamak, mikro-benchmark yapmak değil.
 * Ölçümler ısınma turu sonrası alınır.
 */

const timeIt = (fn: () => void): number => {
  fn() // ısınma (JIT)
  const t0 = performance.now()
  fn()
  return performance.now() - t0
}

describe('performance: trafik modeli', () => {
  it('forecastDurations 288 nokta (24 sa × 5 dk) < 50ms', () => {
    const ms = timeIt(() => {
      const list = forecastDurations(2100, 600, new Date(2025, 5, 17, 8, 0), 24 * 60, 5)
      expect(list).toHaveLength(289)
    })
    expect(ms).toBeLessThan(50)
  })

  it('findBestDeparture 289 noktalı seri < 5ms', () => {
    const list = forecastDurations(2100, 600, new Date(2025, 5, 17, 8, 0), 24 * 60, 5)
    const ms = timeIt(() => {
      findBestDeparture(list)
    })
    expect(ms).toBeLessThan(5)
  })
})

describe('performance: geo', () => {
  it('haversine 100.000 çağrı < 200ms', () => {
    const a = { lat: 41.0082, lng: 28.9784 }
    const b = { lat: 39.9334, lng: 32.8597 }
    let acc = 0
    const ms = timeIt(() => {
      for (let i = 0; i < 100_000; i++) {
        acc += haversineMeters(a, { lat: b.lat + (i % 100) * 0.0001, lng: b.lng })
      }
    })
    expect(acc).toBeGreaterThan(0)
    expect(ms).toBeLessThan(200)
  })
})

describe('performance: rota kartı pipeline (1000 kart)', () => {
  it('format + sort pipeline < 100ms', () => {
    // 1000 sentetik rota kartı verisi
    const routes: RouteAlternative[] = Array.from({ length: 1000 }, (_, i) => ({
      id: `route-${i}`,
      summary: `Güzergâh ${i}`,
      durationSec: 600 + ((i * 733) % 5400),
      distanceM: 3000 + ((i * 977) % 60000),
      trafficDelaySec: (i * 137) % 900,
      polyline: '',
      steps: [],
      hasTolls: i % 3 === 0,
    }))

    let outLen = 0
    const ms = timeIt(() => {
      const formatted = routes.map((r) => ({
        id: r.id,
        duration: formatDuration(r.durationSec),
        distance: formatDistance(r.distanceM),
        delayMin: Math.round(r.trafficDelaySec / 60),
      }))
      formatted.sort((a, b) => a.delayMin - b.delayMin)
      outLen = formatted.length
    })
    expect(outLen).toBe(1000)
    expect(ms).toBeLessThan(100)
  })
})

describe('performance: MockRoutingService', () => {
  const NO_AVOID: AvoidOptions = { tolls: false, highways: false, ferries: false }
  const kadikoy: Place = {
    id: 'ist-kadikoy',
    name: 'Kadıköy',
    address: 'Caferağa, Kadıköy/İstanbul',
    latLng: { lat: 40.9903, lng: 29.0244 },
    kind: 'neighborhood',
  }
  const kizilay: Place = {
    id: 'ank-kizilay',
    name: 'Kızılay',
    address: 'Kızılay, Çankaya/Ankara',
    latLng: { lat: 39.9208, lng: 32.8541 },
    kind: 'neighborhood',
  }

  it('computeRoutes hesaplama süresi (enjekte latency hariç) < 20ms', async () => {
    // latencyMs 0 → ölçülen süre neredeyse tamamen hesaplama (polyline+steps+profil)
    const svc = new MockRoutingService({ now: () => new Date(2025, 5, 17, 18, 15), latencyMs: 0 })
    await svc.computeRoutes(kadikoy, kizilay, { travelMode: 'drive', avoid: NO_AVOID }) // ısınma
    const t0 = performance.now()
    const routes = await svc.computeRoutes(kadikoy, kizilay, { travelMode: 'drive', avoid: NO_AVOID })
    const ms = performance.now() - t0
    expect(routes.length).toBe(3)
    expect(ms).toBeLessThan(20)
  })

  it('yer araması (searchKnownPlaces) 1000 sorgu < 100ms', () => {
    // Not: MockRoutingService.autocomplete her çağrıda sleep(0) içerir (event-loop
    // maliyeti ~1ms); gerçek hesaplama senkron searchKnownPlaces'tir.
    searchKnownPlaces('kad') // ısınma
    const t0 = performance.now()
    for (let i = 0; i < 1000; i++) {
      searchKnownPlaces(i % 2 ? 'kad' : 'ank')
    }
    const ms = performance.now() - t0
    expect(ms).toBeLessThan(100)
  })

  it('syntheticPath + encodePolyline 40 segment × 1000 kez < 200ms', () => {
    const ms = timeIt(() => {
      for (let i = 0; i < 1000; i++) {
        const path = syntheticPath(kadikoy.latLng!, kizilay.latLng!, 40, 0.12, 1.4)
        encodePolyline(path)
      }
    })
    expect(ms).toBeLessThan(200)
  })
})
