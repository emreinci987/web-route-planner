import type { LatLng } from './types'

const EARTH_RADIUS_M = 6371000

const toRad = (deg: number) => (deg * Math.PI) / 180

/** İki nokta arası büyük-dağire mesafesi (metre) */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Google encoded polyline algoritması */
export function encodePolyline(points: LatLng[]): string {
  let result = ''
  let prevLat = 0
  let prevLng = 0

  const encodeValue = (value: number): string => {
    let v = value < 0 ? ~(value << 1) : value << 1
    let out = ''
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63)
      v >>= 5
    }
    out += String.fromCharCode(v + 63)
    return out
  }

  for (const p of points) {
    const lat = Math.round(p.lat * 1e5)
    const lng = Math.round(p.lng * 1e5)
    result += encodeValue(lat - prevLat)
    result += encodeValue(lng - prevLng)
    prevLat = lat
    prevLng = lng
  }
  return result
}

/** Google encoded polyline çözümü */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = []
  let index = 0
  let lat = 0
  let lng = 0

  const decodeValue = (): number => {
    let result = 0
    let shift = 0
    let byte = 0
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20 && index < encoded.length)
    return result & 1 ? ~(result >> 1) : result >> 1
  }

  while (index < encoded.length) {
    lat += decodeValue()
    lng += decodeValue()
    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }
  return points
}

export interface GeoBounds {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
}

export function boundsOf(points: LatLng[]): GeoBounds | null {
  if (points.length === 0) return null
  let minLat = Infinity
  let maxLat = -Infinity
  let minLng = Infinity
  let maxLng = -Infinity
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat
    if (p.lat > maxLat) maxLat = p.lat
    if (p.lng < minLng) minLng = p.lng
    if (p.lng > maxLng) maxLng = p.lng
  }
  return { minLat, maxLat, minLng, maxLng }
}

/**
 * İki nokta arasında hafif kıvrımlı sentetik yol noktaları üretir.
 * curvature: -1..1 yan sapma yönü/şiddeti (0 = düz çizgi), bendPhase kıvrım fazı.
 */
export function syntheticPath(
  from: LatLng,
  to: LatLng,
  segments = 36,
  curvature = 0.12,
  bendPhase = 1.7,
): LatLng[] {
  const pts: LatLng[] = []
  // enlem düzleminde metre ölçeği için boylamı cos(lat) ile düzelt
  const cosLat = Math.cos(toRad((from.lat + to.lat) / 2))
  const dx = (to.lng - from.lng) * cosLat
  const dy = to.lat - from.lat
  const len = Math.hypot(dx, dy) || 1
  // dik birim vektör
  const nx = -dy / len
  const ny = dx / len

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    // sinüzoidal sapma: uçlarda 0, ortada maksimum
    const sway = Math.sin(t * Math.PI) * Math.sin(t * Math.PI * bendPhase + 0.6) * curvature
    const offLng = (nx * sway) / cosLat
    const offLat = ny * sway
    pts.push({
      lat: from.lat + (to.lat - from.lat) * t + offLat,
      lng: from.lng + (to.lng - from.lng) * t + offLng,
    })
  }
  return pts
}
