import type { Place } from './types'

/** localStorage tabanlı son aramalar — UI katmanı yardımcıları (tarayıcı-only, guard'lı) */

const PLACES_KEY = 'yz-recent-places'
const ROUTES_KEY = 'yz-recent-routes'
const MAX_ITEMS = 5

export interface RecentRoute {
  origin: Place
  destination: Place
  at: number
}

function read<T>(key: string): T[] {
  try {
    const raw = globalThis.localStorage?.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function write<T>(key: string, items: T[]): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(items))
  } catch {
    /* storage kapalı olabilir */
  }
}

export function getRecentPlaces(): Place[] {
  return read<Place>(PLACES_KEY)
}

export function pushRecentPlace(place: Place): void {
  const items = [place, ...getRecentPlaces().filter((p) => p.id !== place.id)].slice(0, MAX_ITEMS)
  write(PLACES_KEY, items)
}

export function getRecentRoutes(): RecentRoute[] {
  return read<RecentRoute>(ROUTES_KEY)
}

export function pushRecentRoute(origin: Place, destination: Place): void {
  const items = [
    { origin, destination, at: Date.now() },
    ...getRecentRoutes().filter(
      (r) => !(r.origin.id === origin.id && r.destination.id === destination.id),
    ),
  ].slice(0, MAX_ITEMS)
  write(ROUTES_KEY, items)
}
