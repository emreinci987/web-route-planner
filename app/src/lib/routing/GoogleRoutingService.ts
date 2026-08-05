import { forecastDurations, forecastDurationsAround } from '../predict/trafficModel'
import type {
  DepartureForecast,
  Maneuver,
  Place,
  PlaceKind,
  RouteAlternative,
  RouteStep,
  TrafficLevel,
  TravelMode,
} from '../types'
import { GOOGLE_MAPS_API_KEY } from './RoutingService'
import type { ComputeRoutesOptions, RoutingService } from './RoutingService'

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

interface PlacesAutocompletePrediction {
  placeId?: string
  text?: { text?: string }
  structuredFormat?: {
    mainText?: { text?: string }
    secondaryText?: { text?: string }
  }
  types?: string[]
}

interface PlacesAutocompleteResponse {
  suggestions?: { placePrediction?: PlacesAutocompletePrediction }[]
  error?: { message?: string }
}

interface PlaceDetailsResponse {
  id?: string
  displayName?: { text?: string }
  formattedAddress?: string
  location?: { latitude?: number; longitude?: number }
  error?: { message?: string }
}

function inferKind(types?: string[]): PlaceKind {
  if (!types) return 'address'
  if (types.includes('airport')) return 'airport'
  if (types.includes('transit_station') || types.includes('bus_station')) return 'transit'
  if (
    types.includes('neighborhood') ||
    types.includes('sublocality') ||
    types.includes('locality') ||
    types.includes('administrative_area_level_4')
  )
    return 'neighborhood'
  if (types.includes('establishment') || types.includes('point_of_interest')) return 'business'
  return 'address'
}

/**
 * Google Maps Platform tabanlı servis:
 * - Places API (New) REST ile yer önerisi + koordinat çözümü
 *   (legacy JS AutocompleteService/PlacesService 2025+ projelerinde kapalı)
 * - Routes API v2 ComputeRoutes (departureTime + trafikli süreler) REST ile
 * - Kalkış-zamanı tahmini: canlı trafik taban değerleri yerel zaman serisi
 *   modeline beslenir (her 5 dk için ayrı ComputeRoutes çağrısı kota maliyeti
 *   doğuracağından tahmin katmanı tek canlı ölçümü ölçekler).
 */
export class GoogleRoutingService implements RoutingService {
  async autocomplete(query: string): Promise<Place[]> {
    if (query.trim().length < 2) return []
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      },
      body: JSON.stringify({
        input: query,
        languageCode: 'tr',
        regionCode: 'tr',
        includedRegionCodes: ['tr'],
      }),
    })
    const data = (await res.json()) as PlacesAutocompleteResponse
    if (!res.ok) {
      throw new Error(data.error?.message ?? `Places autocomplete hatası (${res.status})`)
    }
    return (data.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is PlacesAutocompletePrediction => Boolean(p?.placeId))
      .slice(0, 6)
      .map((p): Place => {
        const name = p.structuredFormat?.mainText?.text ?? p.text?.text ?? ''
        const secondary = p.structuredFormat?.secondaryText?.text ?? ''
        return {
          id: p.placeId!,
          name,
          address: secondary || p.text?.text || '',
          latLng: null,
          kind: inferKind(p.types),
        }
      })
  }

  /** Place Details (New) ile koordinat çözümü (autocomplete seçiminde) */
  async resolvePlace(place: Place): Promise<Place> {
    if (place.latLng) return place
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(place.id)}?languageCode=tr`,
      {
        headers: {
          'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
          'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
        },
      },
    )
    const data = (await res.json()) as PlaceDetailsResponse
    const loc = data.location
    if (!res.ok || loc?.latitude == null || loc?.longitude == null) {
      throw new Error(data.error?.message ?? `Yer detayı alınamadı (${res.status})`)
    }
    return {
      ...place,
      name: data.displayName?.text || place.name,
      address: data.formattedAddress || place.address,
      latLng: { lat: loc.latitude, lng: loc.longitude },
    }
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
      // Routes API geçmiş zamanı reddeder ("Timestamp must be set to a future
      // time") — istek gidene kadar geçen süreye karşı 1 dk pay bırak
      departureTime: new Date(Date.now() + 60_000).toISOString(),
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
    start?: Date,
    travelMode?: TravelMode,
  ): Promise<DepartureForecast[]> {
    // planlı pencere + araba: trafik duyarlılığı kalibreli model (gece ölçümüyle
    // bile gelecek pikleri üretir). Diğer modlarda trafik etkisi yok — düz seri.
    if (start && (!travelMode || travelMode === 'drive')) {
      return forecastDurationsAround(
        route.durationSec,
        route.trafficDelaySec,
        new Date(),
        start,
        horizonMinutes,
        stepMinutes,
      )
    }
    return forecastDurations(route.durationSec, route.trafficDelaySec, start ?? new Date(), horizonMinutes, stepMinutes)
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
