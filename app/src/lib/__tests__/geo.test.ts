import { describe, expect, it } from 'vitest'
import { boundsOf, decodePolyline, encodePolyline, haversineMeters, syntheticPath } from '@/lib/geo'
import type { LatLng } from '@/lib/types'

const KADIKOY: LatLng = { lat: 40.9903, lng: 29.0244 }
const BESIKTAS: LatLng = { lat: 41.0422, lng: 29.0067 }
const ISTANBUL: LatLng = { lat: 41.0082, lng: 28.9784 }
const ANKARA: LatLng = { lat: 39.9334, lng: 32.8597 }

describe('haversineMeters', () => {
  it('İstanbul–Ankara kuş uçuşu ~350 km (±%20)', () => {
    const d = haversineMeters(ISTANBUL, ANKARA)
    expect(d).toBeGreaterThan(350_000 * 0.8)
    expect(d).toBeLessThan(350_000 * 1.2)
  })

  it('Kadıköy–Beşiktaş 5-8 km bandında', () => {
    const d = haversineMeters(KADIKOY, BESIKTAS)
    expect(d).toBeGreaterThan(5000)
    expect(d).toBeLessThan(8000)
  })

  it('aynı nokta → 0, simetriklik sağlanır', () => {
    expect(haversineMeters(KADIKOY, KADIKOY)).toBe(0)
    expect(haversineMeters(KADIKOY, BESIKTAS)).toBeCloseTo(haversineMeters(BESIKTAS, KADIKOY), 6)
  })

  it('antipod yaklaşık yarım çevre (~20.000 km)', () => {
    const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })
    expect(d).toBeGreaterThan(19_000_000)
    expect(d).toBeLessThan(21_000_000)
  })

  it('negatif enlem/boylam ile çalışır', () => {
    const d = haversineMeters({ lat: -33.86, lng: 151.2 }, { lat: -37.81, lng: 144.96 }) // Sidney-Melbourne ~714 km
    expect(d).toBeGreaterThan(600_000)
    expect(d).toBeLessThan(850_000)
  })
})

describe('polyline encode/decode', () => {
  it('round-trip: tek nokta', () => {
    const pts = [{ lat: 41.0082, lng: 28.9784 }]
    const decoded = decodePolyline(encodePolyline(pts))
    expect(decoded).toHaveLength(1)
    expect(decoded[0]!.lat).toBeCloseTo(pts[0]!.lat, 5)
    expect(decoded[0]!.lng).toBeCloseTo(pts[0]!.lng, 5)
  })

  it('round-trip: negatif koordinatlar ve çok nokta', () => {
    const pts = [
      { lat: -33.86, lng: 151.2 },
      { lat: -33.9, lng: 151.0 },
      { lat: 41.0, lng: -29.0 },
      { lat: 0.00001, lng: -0.00001 },
    ]
    const decoded = decodePolyline(encodePolyline(pts))
    expect(decoded).toHaveLength(pts.length)
    decoded.forEach((p, i) => {
      expect(p.lat).toBeCloseTo(pts[i]!.lat, 4)
      expect(p.lng).toBeCloseTo(pts[i]!.lng, 4)
    })
  })

  it('Google dokümanındaki bilinen örnek: "_p~iF~ps|U_ulLnnqC_mqNvxq`@"', () => {
    const decoded = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')
    expect(decoded).toHaveLength(3)
    expect(decoded[0]!.lat).toBeCloseTo(38.5, 5)
    expect(decoded[0]!.lng).toBeCloseTo(-120.2, 5)
    expect(decoded[1]!.lat).toBeCloseTo(40.7, 5)
    expect(decoded[1]!.lng).toBeCloseTo(-120.95, 5)
    expect(decoded[2]!.lat).toBeCloseTo(43.252, 5)
    expect(decoded[2]!.lng).toBeCloseTo(-126.453, 5)
  })

  it('bilinen örneği aynen encode eder', () => {
    const pts = [
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]
    expect(encodePolyline(pts)).toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@')
  })

  it('boş dizi → boş string → boş dizi', () => {
    expect(encodePolyline([])).toBe('')
    expect(decodePolyline('')).toEqual([])
  })
})

describe('boundsOf', () => {
  it('boş dizi → null', () => {
    expect(boundsOf([])).toBeNull()
  })
  it('tek nokta → min = max', () => {
    const b = boundsOf([KADIKOY])
    expect(b).toEqual({ minLat: KADIKOY.lat, maxLat: KADIKOY.lat, minLng: KADIKOY.lng, maxLng: KADIKOY.lng })
  })
  it('çok noktada doğru sınırlar (negatif dahil)', () => {
    const pts = [
      { lat: 41.0, lng: 29.0 },
      { lat: -5.5, lng: 40.2 },
      { lat: 39.9, lng: -3.7 },
    ]
    expect(boundsOf(pts)).toEqual({ minLat: -5.5, maxLat: 41.0, minLng: -3.7, maxLng: 40.2 })
  })
})

describe('syntheticPath', () => {
  it('uç noktaları korur, segment+1 nokta üretir', () => {
    const pts = syntheticPath(KADIKOY, BESIKTAS, 40)
    expect(pts).toHaveLength(41)
    expect(pts[0]!.lat).toBeCloseTo(KADIKOY.lat, 6)
    expect(pts[0]!.lng).toBeCloseTo(KADIKOY.lng, 6)
    expect(pts[pts.length - 1]!.lat).toBeCloseTo(BESIKTAS.lat, 6)
    expect(pts[pts.length - 1]!.lng).toBeCloseTo(BESIKTAS.lng, 6)
  })

  it('deterministik: aynı girdi aynı çıktı', () => {
    const a = syntheticPath(ISTANBUL, ANKARA, 20, 0.15, 1.4)
    const b = syntheticPath(ISTANBUL, ANKARA, 20, 0.15, 1.4)
    expect(a).toEqual(b)
  })

  it('curvature=0 düz çizgi üretir', () => {
    const pts = syntheticPath(KADIKOY, BESIKTAS, 10, 0)
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      expect(pts[i]!.lat).toBeCloseTo(KADIKOY.lat + (BESIKTAS.lat - KADIKOY.lat) * t, 5)
    }
  })

  it('aynı nokta (sıfır uzunluk) patlamaz', () => {
    const pts = syntheticPath(KADIKOY, KADIKOY, 8)
    expect(pts).toHaveLength(9)
    for (const p of pts) {
      expect(Number.isFinite(p.lat)).toBe(true)
      expect(Number.isFinite(p.lng)).toBe(true)
    }
  })
})
