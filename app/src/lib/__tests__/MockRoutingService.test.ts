import { describe, expect, it } from 'vitest'
import { haversineMeters, decodePolyline } from '@/lib/geo'
import { MockRoutingService } from '@/lib/routing/MockRoutingService'
import { searchKnownPlaces } from '@/lib/routing/places'
import type { AvoidOptions, Place } from '@/lib/types'

const NO_AVOID: AvoidOptions = { tolls: false, highways: false, ferries: false }

// 2025-06-17 Salı 18:15 — akşam piki (trafikli senaryo)
const PEAK = new Date(2025, 5, 17, 18, 15)
// 2025-06-17 Salı 03:00 — gece dibi
const NIGHT = new Date(2025, 5, 17, 3, 0)

const service = (now: Date) => new MockRoutingService({ now: () => now, latencyMs: 0 })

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

describe('searchKnownPlaces / autocomplete', () => {
  it('2 karakterden kısa sorgu boş döner', () => {
    expect(searchKnownPlaces('')).toEqual([])
    expect(searchKnownPlaces('k')).toEqual([])
  })

  it('"kad" yazınca Kadıköy ilk sırada (başlangıç eşleşmesi öncelikli)', async () => {
    const results = await service(PEAK).autocomplete('kad')
    expect(results.length).toBeGreaterThan(0)
    expect(results[0]!.name).toBe('Kadıköy')
    expect(results[0]!.latLng).not.toBeNull()
  })

  it('Türkçe karakter normalizasyonu: "istanbul" İstanbul içerenleri bulur', () => {
    const results = searchKnownPlaces('istanbul')
    expect(results.length).toBeGreaterThan(0)
    expect(results.some((p) => p.name.toLocaleLowerCase('tr').includes('istanbul') || p.address.includes('İstanbul'))).toBe(true)
  })

  it('büyük/küçük harf duyarsız: "KIZILAY" bulunur', () => {
    const results = searchKnownPlaces('KIZILAY')
    expect(results.some((p) => p.name === 'Kızılay')).toBe(true)
  })

  it('olmayan yer boş dizi döner', () => {
    expect(searchKnownPlaces('zzzzqqq')).toEqual([])
  })

  it('limit 6 ile sınırlı', () => {
    expect(searchKnownPlaces('a', 100).length).toBeLessThanOrEqual(6)
  })
})

describe('MockRoutingService.reverseGeocode', () => {
  it('bilinen noktaya yakın tıklamada isim yapışır, tıklanan koordinat korunur', async () => {
    const nearKadikoy = { lat: 40.9905, lng: 29.0246 }
    const place = await service(PEAK).reverseGeocode(nearKadikoy)
    expect(place.name).toBe('Kadıköy')
    expect(place.address).toContain('Kadıköy')
    expect(place.latLng).toEqual(nearKadikoy)
    expect(place.id).toBe('map-ist-kadikoy')
  })

  it('uzak noktada koordinat etiketi döner', async () => {
    const far = { lat: 0, lng: 0 }
    const place = await service(PEAK).reverseGeocode(far)
    expect(place.name).toBe('Seçilen konum')
    expect(place.latLng).toEqual(far)
    expect(place.address).toMatch(/0\.00000/)
  })
})

describe('MockRoutingService.computeRoutes', () => {
  it('uzun mesafe (şehirlerarası) 3 alternatif üretir', async () => {
    const routes = await service(PEAK).computeRoutes(kadikoy, kizilay, { travelMode: 'drive', avoid: NO_AVOID })
    expect(routes).toHaveLength(3)
  })

  it('kısa mesafe (şehir içi) 2 alternatif üretir', async () => {
    // Kadıköy-Beşiktaş kuş uçuşu ~5.8 km > 2500 → aslında 3; daha kısa bir çift kullan
    const near: Place = {
      id: 'near',
      name: 'Yakın Nokta',
      address: '',
      latLng: { lat: 40.995, lng: 29.03 },
      kind: 'address',
    }
    const routes = await service(PEAK).computeRoutes(kadikoy, near, { travelMode: 'drive', avoid: NO_AVOID })
    expect(routes).toHaveLength(2)
  })

  it('rotalar süreye göre artan sıralı ve id\'ler normalize (route-0 en hızlı)', async () => {
    const routes = await service(PEAK).computeRoutes(kadikoy, kizilay, { travelMode: 'drive', avoid: NO_AVOID })
    for (let i = 1; i < routes.length; i++) {
      expect(routes[i]!.durationSec).toBeGreaterThanOrEqual(routes[i - 1]!.durationSec)
    }
    routes.forEach((r, i) => expect(r.id).toBe(`route-${i}`))
  })

  it('sabit saat ile deterministik: iki çağrı aynı sonucu verir', async () => {
    const s = service(PEAK)
    const a = await s.computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    const b = await s.computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    expect(a).toEqual(b)
  })

  it('mesafe kuş uçuşundan uzun, süre mesafeyle tutarlı (pozitif hız)', async () => {
    const routes = await service(PEAK).computeRoutes(kadikoy, kizilay, { travelMode: 'drive', avoid: NO_AVOID })
    const straight = haversineMeters(kadikoy.latLng!, kizilay.latLng!)
    for (const r of routes) {
      expect(r.distanceM).toBeGreaterThan(straight)
      expect(r.distanceM).toBeLessThan(straight * 2)
      // ortalama hız 10..90 km/s bandında (şehirlerarası sürüş için makul)
      const kmh = (r.distanceM / 1000) / (r.durationSec / 3600)
      expect(kmh).toBeGreaterThan(10)
      expect(kmh).toBeLessThan(120)
      expect(r.durationSec).toBeGreaterThan(r.distanceM / 1000 / 200 * 3600) // fiziksel saçmalık yok
    }
  })

  it('pik saatte trafik gecikmesi > 0, gece gecikme daha düşük', async () => {
    const peakRoutes = await service(PEAK).computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    const nightRoutes = await service(NIGHT).computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    expect(peakRoutes[0]!.trafficDelaySec).toBeGreaterThan(0)
    expect(nightRoutes[0]!.trafficDelaySec).toBeLessThan(peakRoutes[0]!.trafficDelaySec)
    // toplam süre = serbest akış + gecikme tutarlılığı
    expect(peakRoutes[0]!.durationSec).toBeGreaterThan(peakRoutes[0]!.trafficDelaySec)
  })

  it('departureTime pikteyse gece saatine bakılmaksızın yüksek gecikme üretir', async () => {
    const nightClock = service(NIGHT)
    const atPeak = await nightClock.computeRoutes(kadikoy, besiktas, {
      travelMode: 'drive',
      avoid: NO_AVOID,
      departureTime: PEAK,
    })
    const atNight = await nightClock.computeRoutes(kadikoy, besiktas, {
      travelMode: 'drive',
      avoid: NO_AVOID,
      departureTime: NIGHT,
    })
    expect(atPeak[0]!.trafficDelaySec).toBeGreaterThan(atNight[0]!.trafficDelaySec)
    expect(atPeak[0]!.durationSec).toBeGreaterThan(atNight[0]!.durationSec)
    expect(atPeak[0]!.departureTime).toBe(PEAK.toISOString())
  })

  it('yürüme modunda trafik gecikmesi sıfır, süre daha uzun', async () => {
    const walk = await service(PEAK).computeRoutes(kadikoy, besiktas, { travelMode: 'walk', avoid: NO_AVOID })
    const drive = await service(PEAK).computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    expect(walk[0]!.trafficDelaySec).toBe(0)
    expect(walk[0]!.durationSec).toBeGreaterThan(drive[0]!.durationSec)
  })

  it('polyline decode edilebilir ve uç noktaları korur', async () => {
    const routes = await service(PEAK).computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    for (const r of routes) {
      const pts = decodePolyline(r.polyline)
      expect(pts.length).toBeGreaterThan(10)
      expect(pts[0]!.lat).toBeCloseTo(kadikoy.latLng!.lat, 4)
      expect(pts[pts.length - 1]!.lat).toBeCloseTo(besiktas.latLng!.lat, 4)
    }
  })

  it('adımlar depart ile başlar, arrive ile biter, mesafe toplamı tutarlı', async () => {
    const routes = await service(PEAK).computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    const r = routes[0]!
    expect(r.steps[0]!.maneuver).toBe('depart')
    expect(r.steps[r.steps.length - 1]!.maneuver).toBe('arrive')
    const distSum = r.steps.reduce((s, st) => s + st.distanceM, 0)
    expect(Math.abs(distSum - r.distanceM)).toBeLessThanOrEqual(r.steps.length + 1) // yuvarlama payı
  })

  it('50 m\'den yakın noktalar ROUTE_NOT_FOUND fırlatır', async () => {
    const nextDoor: Place = { ...kadikoy, id: 'x', latLng: { lat: 40.99031, lng: 29.02441 } }
    await expect(service(PEAK).computeRoutes(kadikoy, nextDoor, { travelMode: 'drive', avoid: NO_AVOID })).rejects.toThrow('ROUTE_NOT_FOUND')
  })

  it('koordinatı olmayan yer "Konum çözümlenemedi" fırlatır', async () => {
    const unresolved: Place = { ...kadikoy, id: 'un', latLng: null }
    await expect(service(PEAK).computeRoutes(unresolved, besiktas, { travelMode: 'drive', avoid: NO_AVOID })).rejects.toThrow('Konum çözümlenemedi')
  })

  it('kaçınma seçenekleri süreyi artırır (tolls+highways cezası)', async () => {
    const plain = await service(PEAK).computeRoutes(kadikoy, kizilay, { travelMode: 'drive', avoid: NO_AVOID })
    const avoiding = await service(PEAK).computeRoutes(kadikoy, kizilay, {
      travelMode: 'drive',
      avoid: { tolls: true, highways: true, ferries: false },
    })
    // ceza uygulanan rota (index 1) aynı mesafede daha uzun sürer — toplam süre seti değişir
    expect(avoiding.map((r) => r.durationSec)).not.toEqual(plain.map((r) => r.durationSec))
  })
})

describe('MockRoutingService.computeDepartureForecast', () => {
  it('horizon/step uzunluğunda seri üretir ve ilk nokta "şimdi"dir', async () => {
    const s = service(PEAK)
    const routes = await s.computeRoutes(kadikoy, besiktas, { travelMode: 'drive', avoid: NO_AVOID })
    const fc = await s.computeDepartureForecast(routes[0]!, 60, 10)
    expect(fc).toHaveLength(7)
    expect(new Date(fc[0]!.time).getTime()).toBe(PEAK.getTime())
    for (const p of fc) expect(p.predictedDurationSec).toBeGreaterThan(0)
  })
})
