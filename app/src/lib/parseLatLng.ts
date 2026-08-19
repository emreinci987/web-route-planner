import type { LatLng } from './types'

/**
 * "41.0369, 28.985" / "41.0369 28.985" / "41.0369;28.985" → LatLng.
 * Geçersiz veya aralık dışıysa null.
 */
export function parseLatLng(input: string): LatLng | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s/]+\s*(-?\d+(?:\.\d+)?)\s*$/.exec(input)
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return { lat, lng }
}
