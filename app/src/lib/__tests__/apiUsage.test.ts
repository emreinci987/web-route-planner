import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getApiUsage,
  installApiUsageFetch,
  recordApiRequest,
  resetApiUsage,
  subscribeApiUsage,
} from '@/lib/apiUsage'

describe('apiUsage oturum sayacı', () => {
  afterEach(() => {
    resetApiUsage()
    vi.unstubAllGlobals()
  })

  it('kayıt toplamı artırır ve aboneleri bilgilendirir', () => {
    const seen: number[] = []
    const unsub = subscribeApiUsage((s) => seen.push(s.total))
    recordApiRequest('https://routes.googleapis.com/directions/v2:computeRoutes')
    recordApiRequest('https://places.googleapis.com/v1/places:autocomplete')
    unsub()
    expect(getApiUsage().total).toBe(2)
    expect(seen).toEqual([1, 2])
  })

  it('aynı origin statik dosyaları saymaz', () => {
    recordApiRequest('/logo.svg')
    recordApiRequest('http://localhost:5173/src/main.tsx')
    expect(getApiUsage().total).toBe(0)
  })

  it('fetch sarmalayıcı googleapis ve rainviewer isteklerini sayar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({}) })),
    )
    installApiUsageFetch()
    await fetch('https://weather.googleapis.com/v1/currentConditions:lookup')
    await fetch('https://api.rainviewer.com/public/weather-maps.json')
    expect(getApiUsage().total).toBe(2)
  })
})
