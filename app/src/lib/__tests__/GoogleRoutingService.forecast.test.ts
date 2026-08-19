import { afterEach, describe, expect, it, vi } from 'vitest'
import { GoogleRoutingService } from '@/lib/routing/GoogleRoutingService'
import type { Place, RouteAlternative } from '@/lib/types'

const origin: Place = {
  id: 'o',
  name: 'İş',
  address: 'Levent',
  latLng: { lat: 41.08, lng: 29.01 },
  kind: 'business',
}
const destination: Place = {
  id: 'd',
  name: 'Ev',
  address: 'Kadıköy',
  latLng: { lat: 40.99, lng: 29.03 },
  kind: 'neighborhood',
}

function routeAt(start: Date, durationSec = 1800): RouteAlternative {
  return {
    id: 'route-0',
    summary: 'test',
    durationSec,
    distanceM: 12000,
    trafficDelaySec: 300,
    polyline: '',
    steps: [],
    hasTolls: false,
    departureTime: start.toISOString(),
  }
}

const sampleCtx = { origin, destination, avoid: { tolls: false, highways: false, ferries: false } }

describe('GoogleRoutingService.computeDepartureForecast — 30 dk Google örnekleri', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sürüşte 30 dk aralıkla süre-only çağrı yapar, alternatif istemez, t=0 ölçümü yeniden kullanır', async () => {
    const start = new Date(Date.now() + 120_000)
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        computeAlternativeRoutes?: boolean
        departureTime?: string
      }
      const offsetMin = Math.round((Date.parse(body.departureTime ?? '') - start.getTime()) / 60_000)
      return {
        ok: true,
        json: async () => ({ routes: [{ duration: `${2000 + offsetMin}s` }] }),
      }
    })
    vi.stubGlobal('fetch', fetchMock)

    const svc = new GoogleRoutingService()
    const fc = await svc.computeDepartureForecast(routeAt(start), 120, 5, start, 'drive', sampleCtx)

    expect(fc).toHaveLength(25)
    expect(fetchMock).toHaveBeenCalledTimes(4)
    for (const [, init] of fetchMock.mock.calls) {
      const body = JSON.parse(String(init?.body)) as { computeAlternativeRoutes?: boolean }
      expect(body.computeAlternativeRoutes).toBe(false)
      const mask = (init?.headers as Record<string, string>)['X-Goog-FieldMask']
      expect(mask).toBe('routes.duration')
    }
    expect(fc[0]!.predictedDurationSec).toBe(1800)
    const at30 = fc.find((p) => Math.abs(Date.parse(p.time) - start.getTime() - 30 * 60_000) < 1000)
    expect(at30?.predictedDurationSec).toBe(2030)
  })

  it('yürüyüşte veya bağlam yokken Google örneği atmaz', async () => {
    const start = new Date(Date.now() + 120_000)
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const svc = new GoogleRoutingService()
    await svc.computeDepartureForecast(routeAt(start), 120, 5, start, 'walk', sampleCtx)
    await svc.computeDepartureForecast(routeAt(start), 120, 5, start, 'drive')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('örnek çağrısı düşerse yerel eğriyi döndürür (forecast kırılmaz)', async () => {
    const start = new Date(Date.now() + 120_000)
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })))
    const svc = new GoogleRoutingService()
    const fc = await svc.computeDepartureForecast(routeAt(start), 120, 5, start, 'drive', sampleCtx)
    expect(fc).toHaveLength(25)
    expect(fc[0]!.predictedDurationSec).toBeGreaterThan(0)
  })
})
