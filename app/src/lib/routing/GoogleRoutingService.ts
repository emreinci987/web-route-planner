import {
  calibrateForecastWithAnchors,
  forecastDurations,
  forecastDurationsAround,
  sampleOffsetsMin,
  type DurationAnchor,
} from '../predict/trafficModel'
import type {
  DepartureForecast,
  LatLng,
  Maneuver,
  Place,
  PlaceKind,
  RouteAlternative,
  RouteStep,
  TrafficLevel,
  TravelMode,
} from '../types'
import { GOOGLE_MAPS_API_KEY } from './RoutingService'
import type { ComputeRoutesOptions, ForecastSampleContext, RoutingService } from './RoutingService'
import { placeFromLatLng } from './places'
import { effectiveDepartureTime } from './departureTime'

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
 * - Routes API v2 ComputeRoutes (departureTime + trafficModel + trafikli süreler) REST ile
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

  async reverseGeocode(latLng: LatLng): Promise<Place> {
    const named = (await reverseGeocodeGoogle(latLng)) ?? (await nearbyPlace(latLng))
    return named ?? placeFromLatLng(latLng)
  }

  async computeRoutes(
    origin: Place,
    destination: Place,
    options: ComputeRoutesOptions,
  ): Promise<RouteAlternative[]> {
    if (!origin.latLng || !destination.latLng) {
      throw new Error('Konum çözümlenemedi')
    }
    const at = effectiveDepartureTime(options.departureTime)
    const body = {
      origin: { location: { latLng: { latitude: origin.latLng.lat, longitude: origin.latLng.lng } } },
      destination: {
        location: { latLng: { latitude: destination.latLng.lat, longitude: destination.latLng.lng } },
      },
      travelMode: TRAVEL_MODE_MAP[options.travelMode] ?? 'DRIVE',
      routingPreference: options.travelMode === 'drive' ? 'TRAFFIC_AWARE_OPTIMAL' : undefined,
      // Haftanın günü + mevsim, departureTime takviminden gelir; ayrı bir sezon API'si yok.
      trafficModel: options.travelMode === 'drive' ? 'BEST_GUESS' : undefined,
      computeAlternativeRoutes: true,
      departureTime: at.toISOString(),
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
        departureTime: at.toISOString(),
      }
    })
  }

  /** Süre-only ComputeRoutes — alternatif yok; hata olursa null (eğriyi kırmaz). */
  private async computeDurationOnly(
    origin: Place,
    destination: Place,
    options: ComputeRoutesOptions,
  ): Promise<number | null> {
    if (!origin.latLng || !destination.latLng) return null
    const at = effectiveDepartureTime(options.departureTime)
    try {
      const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
          'X-Goog-FieldMask': 'routes.duration',
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: origin.latLng.lat, longitude: origin.latLng.lng } } },
          destination: {
            location: { latLng: { latitude: destination.latLng.lat, longitude: destination.latLng.lng } },
          },
          travelMode: TRAVEL_MODE_MAP[options.travelMode] ?? 'DRIVE',
          routingPreference: options.travelMode === 'drive' ? 'TRAFFIC_AWARE_OPTIMAL' : undefined,
          trafficModel: options.travelMode === 'drive' ? 'BEST_GUESS' : undefined,
          computeAlternativeRoutes: false,
          departureTime: at.toISOString(),
          avoidTolls: options.avoid.tolls || undefined,
          avoidHighways: options.avoid.highways || undefined,
          avoidFerries: options.avoid.ferries || undefined,
          languageCode: 'tr',
          units: 'METRIC',
        }),
      })
      const data = (await res.json()) as RoutesApiResponse
      if (!res.ok || !data.routes?.[0]?.duration) return null
      return parseDurationSec(data.routes[0].duration)
    } catch {
      return null
    }
  }

  async computeDepartureForecast(
    route: RouteAlternative,
    horizonMinutes: number,
    stepMinutes: number,
    start?: Date,
    travelMode?: TravelMode,
    sample?: ForecastSampleContext,
  ): Promise<DepartureForecast[]> {
    // planlı pencere + araba: trafik duyarlılığı kalibreli model.
    // Ölçüm referansı, rotanın hesaplandığı kalkış anı (şimdi değil).
    const measuredAt = route.departureTime ? new Date(route.departureTime) : new Date()
    const seriesStart = start ?? measuredAt
    const local =
      start && (!travelMode || travelMode === 'drive')
        ? forecastDurationsAround(
            route.durationSec,
            route.trafficDelaySec,
            measuredAt,
            start,
            horizonMinutes,
            stepMinutes,
          )
        : forecastDurations(
            route.durationSec,
            route.trafficDelaySec,
            seriesStart,
            horizonMinutes,
            stepMinutes,
          )

    const drive = !travelMode || travelMode === 'drive'
    if (!drive || !sample?.origin.latLng || !sample.destination.latLng) return local

    const anchors: DurationAnchor[] = []
    await Promise.all(
      sampleOffsetsMin(horizonMinutes).map(async (offsetMin) => {
        const t = new Date(seriesStart.getTime() + offsetMin * 60_000)
        if (Math.abs(t.getTime() - measuredAt.getTime()) <= 90_000) {
          anchors.push({ timeMs: t.getTime(), durationSec: route.durationSec })
          return
        }
        const at = effectiveDepartureTime(t)
        if (Math.abs(at.getTime() - t.getTime()) > 90_000) return
        const durationSec = await this.computeDurationOnly(sample.origin, sample.destination, {
          travelMode: travelMode ?? 'drive',
          avoid: sample.avoid,
          departureTime: t,
        })
        if (durationSec != null) anchors.push({ timeMs: t.getTime(), durationSec })
      }),
    )

    return calibrateForecastWithAnchors(local, anchors)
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

interface GeocodeJsonResponse {
  status?: string
  results?: {
    place_id?: string
    formatted_address?: string
    address_components?: { long_name?: string; types?: string[] }[]
  }[]
}

interface NearbySearchResponse {
  places?: {
    id?: string
    displayName?: { text?: string }
    formattedAddress?: string
  }[]
  error?: { message?: string }
}

const NAME_TYPES = ['route', 'neighborhood', 'sublocality', 'locality', 'administrative_area_level_2']

async function reverseGeocodeGoogle(latLng: LatLng): Promise<Place | null> {
  try {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
    url.searchParams.set('latlng', `${latLng.lat},${latLng.lng}`)
    url.searchParams.set('language', 'tr')
    url.searchParams.set('key', GOOGLE_MAPS_API_KEY)
    const res = await fetch(url)
    if (!res.ok) return null
    const data = (await res.json()) as GeocodeJsonResponse
    if (data.status !== 'OK' || !data.results?.[0]) return null
    const top = data.results[0]
    const named = top.address_components?.find((c) => c.types?.some((t) => NAME_TYPES.includes(t)))
    return placeFromLatLng(latLng, {
      id: top.place_id ? `map-${top.place_id}` : undefined,
      name: named?.long_name || top.formatted_address?.split(',')[0]?.trim() || 'Seçilen konum',
      address: top.formatted_address || undefined,
    })
  } catch {
    return null
  }
}

async function nearbyPlace(latLng: LatLng): Promise<Place | null> {
  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress',
      },
      body: JSON.stringify({
        maxResultCount: 1,
        rankPreference: 'DISTANCE',
        languageCode: 'tr',
        includedTypes: ['point_of_interest'],
        locationRestriction: {
          circle: {
            center: { latitude: latLng.lat, longitude: latLng.lng },
            radius: 80,
          },
        },
      }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as NearbySearchResponse
    const p = data.places?.[0]
    if (!p?.displayName?.text) return null
    return placeFromLatLng(latLng, {
      id: p.id ? `map-${p.id}` : undefined,
      name: p.displayName.text,
      address: p.formattedAddress,
      kind: 'business',
    })
  } catch {
    return null
  }
}
