import { forecastDurations } from '../predict/trafficModel'
import type {
  DepartureForecast,
  Maneuver,
  Place,
  RouteAlternative,
  RouteStep,
  TrafficLevel,
} from '../types'
import { GOOGLE_MAPS_API_KEY } from './RoutingService'
import type { ComputeRoutesOptions, RoutingService } from './RoutingService'

/** Maps JS script'i APIProvider tarafından yüklenir — burada hazır olmasını bekleriz */
async function waitForGoogleMaps(timeoutMs = 12_000): Promise<typeof google.maps> {
  const start = Date.now()
  for (;;) {
    const g = (globalThis as { google?: { maps?: typeof google.maps } }).google
    if (g?.maps) return g.maps
    if (Date.now() - start > timeoutMs) {
      throw new Error('Google Maps yüklenemedi (zaman aşımı)')
    }
    await new Promise((r) => setTimeout(r, 100))
  }
}

const TRAVEL_MODE_MAP: Record<string, string> = {
  drive: 'DRIVE',
  walk: 'WALK',
  bicycle: 'BICYCLE',
  transit: 'TRANSIT',
}

const MANEUVER_MAP: Record<string, Maneuver> = {
  DEPART: 'depart',
  STRAIGHT: 'straight',
  TURN_LEFT: 'turn-left',
  TURN_RIGHT: 'turn-right',
  TURN_SLIGHT_LEFT: 'slight-left',
  TURN_SLIGHT_RIGHT: 'slight-right',
  MERGE: 'merge',
  ROUNDABOUT: 'roundabout',
  FERRY: 'ferry',
}

/** "1234s" → 1234 */
function parseDurationSec(value: string | undefined): number {
  if (!value) return 0
  const m = /(-?\d+(?:\.\d+)?)s/.exec(value)
  return m ? Math.round(Number(m[1])) : 0
}

interface RoutesApiStep {
  distanceMeters?: number
  staticDuration?: string
  startLocation?: { latLng?: { latitude: number; longitude: number } }
  navigationInstruction?: { maneuver?: string; instructions?: string }
}

interface RoutesApiRoute {
  duration?: string
  staticDuration?: string
  distanceMeters?: number
  description?: string
  polyline?: { encodedPolyline?: string }
  legs?: { steps?: RoutesApiStep[] }[]
}

interface RoutesApiResponse {
  routes?: RoutesApiRoute[]
  error?: { message?: string }
}

/**
 * Google Maps Platform tabanlı servis:
 * - Places Autocomplete (JS API) ile yer önerisi
 * - Routes API v2 ComputeRoutes (departureTime + trafikli süreler) REST ile
 * - Kalkış-zamanı tahmini: canlı trafik taban değerleri yerel zaman serisi
 *   modeline beslenir (her 5 dk için ayrı ComputeRoutes çağrısı kota maliyeti
 *   doğuracağından tahmin katmanı tek canlı ölçümü ölçekler).
 */
export class GoogleRoutingService implements RoutingService {
  async autocomplete(query: string): Promise<Place[]> {
    if (query.trim().length < 2) return []
    const maps = await waitForGoogleMaps()
    const service = new maps.places.AutocompleteService()
    return new Promise<Place[]>((resolve, reject) => {
      service.getPlacePredictions(
        { input: query, componentRestrictions: { country: 'tr' }, language: 'tr' },
        (predictions, status) => {
          if (status !== maps.places.PlacesServiceStatus.OK || !predictions) {
            if (status === maps.places.PlacesServiceStatus.ZERO_RESULTS) return resolve([])
            return reject(new Error(`Places hatası: ${status}`))
          }
          resolve(
            predictions.slice(0, 6).map((p) => ({
              id: p.place_id ?? p.description ?? '',
              name: p.structured_formatting?.main_text ?? p.description ?? '',
              address: p.structured_formatting?.secondary_text ?? '',
              latLng: null,
              kind: 'address' as const,
            })),
          )
        },
      )
    })
  }

  /** Places Details ile koordinat çözümü (autocomplete seçiminde) */
  async resolvePlace(place: Place): Promise<Place> {
    if (place.latLng) return place
    const maps = await waitForGoogleMaps()
    const service = new maps.places.PlacesService(document.createElement('div'))
    return new Promise<Place>((resolve, reject) => {
      service.getDetails(
        { placeId: place.id, fields: ['geometry', 'name', 'formatted_address'], language: 'tr' },
        (result, status) => {
          const loc = result?.geometry?.location
          if (status !== maps.places.PlacesServiceStatus.OK || !loc) {
            return reject(new Error(`Yer detayı alınamadı: ${status}`))
          }
          resolve({
            ...place,
            latLng: { lat: loc.lat(), lng: loc.lng() },
          })
        },
      )
    })
  }

  async computeRoutes(
    origin: Place,
    destination: Place,
    options: ComputeRoutesOptions,
  ): Promise<RouteAlternative[]> {
    if (!origin.latLng || !destination.latLng) {
      throw new Error('Konum çözümlenemedi')
    }
    const body = {
      origin: { location: { latLng: { latitude: origin.latLng.lat, longitude: origin.latLng.lng } } },
      destination: {
        location: { latLng: { latitude: destination.latLng.lat, longitude: destination.latLng.lng } },
      },
      travelMode: TRAVEL_MODE_MAP[options.travelMode] ?? 'DRIVE',
      routingPreference: options.travelMode === 'drive' ? 'TRAFFIC_AWARE' : undefined,
      computeAlternativeRoutes: true,
      departureTime: new Date().toISOString(),
      avoidTolls: options.avoid.tolls || undefined,
      avoidHighways: options.avoid.highways || undefined,
      avoidFerries: options.avoid.ferries || undefined,
      languageCode: 'tr',
      units: 'METRIC',
    }

    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask':
          'routes.duration,routes.staticDuration,routes.distanceMeters,routes.description,' +
          'routes.polyline.encodedPolyline,routes.legs.steps.distanceMeters,' +
          'routes.legs.steps.staticDuration,routes.legs.steps.startLocation,' +
          'routes.legs.steps.navigationInstruction',
      },
      body: JSON.stringify(body),
    })
    const data = (await res.json()) as RoutesApiResponse
    if (!res.ok) {
      throw new Error(data.error?.message ?? `Routes API hatası (${res.status})`)
    }
    if (!data.routes || data.routes.length === 0) {
      throw new Error('ROUTE_NOT_FOUND')
    }

    return data.routes.slice(0, 3).map((r, i): RouteAlternative => {
      const durationSec = parseDurationSec(r.duration)
      const staticSec = parseDurationSec(r.staticDuration)
      const steps = (r.legs?.[0]?.steps ?? []).map((s): RouteStep => {
        const maneuver = s.navigationInstruction?.maneuver ?? 'STRAIGHT'
        return {
          instruction: s.navigationInstruction?.instructions ?? 'Devam et',
          distanceM: s.distanceMeters ?? 0,
          durationSec: parseDurationSec(s.staticDuration),
          maneuver: MANEUVER_MAP[maneuver] ?? 'straight',
          traffic: guessTraffic(staticSec, s),
          latLng: {
            lat: s.startLocation?.latLng?.latitude ?? origin.latLng!.lat,
            lng: s.startLocation?.latLng?.longitude ?? origin.latLng!.lng,
          },
        }
      })
      return {
        id: `route-${i}`,
        summary: r.description || `Güzergâh ${i + 1}`,
        durationSec,
        distanceM: r.distanceMeters ?? 0,
        trafficDelaySec: Math.max(0, durationSec - staticSec),
        polyline: r.polyline?.encodedPolyline ?? '',
        steps,
        hasTolls: false,
      }
    })
  }

  async computeDepartureForecast(
    route: RouteAlternative,
    horizonMinutes: number,
    stepMinutes: number,
  ): Promise<DepartureForecast[]> {
    return forecastDurations(route.durationSec, route.trafficDelaySec, new Date(), horizonMinutes, stepMinutes)
  }
}

/** Routes API adım-bazlı trafik döndürmediğinde hız oranından tahmin */
function guessTraffic(_routeStaticSec: number, step: RoutesApiStep): TrafficLevel {
  const dist = step.distanceMeters ?? 0
  const dur = parseDurationSec(step.staticDuration)
  if (dist <= 0 || dur <= 0) return 'free'
  const kmh = dist / 1000 / (dur / 3600)
  if (kmh < 18) return 'heavy'
  if (kmh < 32) return 'moderate'
  return 'free'
}
