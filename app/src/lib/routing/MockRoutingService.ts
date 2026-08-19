import { decodePolyline, encodePolyline, haversineMeters, syntheticPath } from '../geo'
import { forecastDurations, forecastDurationsAround, trafficProfile } from '../predict/trafficModel'
import type {
  DepartureForecast,
  LatLng,
  Maneuver,
  Place,
  RouteAlternative,
  RouteStep,
  TrafficLevel,
  TravelMode,
} from '../types'
import type { ComputeRoutesOptions, ForecastSampleContext, RoutingService } from './RoutingService'
import { nearestKnownPlace, placeFromLatLng, searchKnownPlaces } from './places'

interface MockClock {
  now: () => Date
  /** Yapay gecikme (ms) — UI skeleton'larını göstermek için; testlerde 0 verilebilir */
  latencyMs: number
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Mod bazlı ortalama hız (km/s) ve trafik duyarlılığı */
const MODE_PROFILE: Record<string, { kmh: number; trafficFactor: number }> = {
  drive: { kmh: 34, trafficFactor: 0.55 },
  walk: { kmh: 5, trafficFactor: 0 },
  bicycle: { kmh: 16, trafficFactor: 0.05 },
  transit: { kmh: 27, trafficFactor: 0.2 },
}

type Region = 'istanbul' | 'ankara' | 'izmir' | 'intercity'

function regionOf(p: LatLng): Exclude<Region, 'intercity'> {
  // kaba bölge sınırları
  if (p.lat > 40.4 && p.lat < 41.6 && p.lng > 27.8 && p.lng < 30.2) return 'istanbul'
  if (p.lat > 39.4 && p.lat < 40.4 && p.lng > 32.2 && p.lng < 33.4) return 'ankara'
  if (p.lat > 38.0 && p.lat < 38.8 && p.lng > 26.6 && p.lng < 27.6) return 'izmir'
  // bilinmeyen — en yakın bölgeye indirgeme yerine istanbul varsay
  return 'istanbul'
}

const SUMMARIES: Record<Region, string[]> = {
  istanbul: ['D-100 üzerinden', 'TEM üzerinden', 'Sahil yolu'],
  ankara: ['Eskişehir Yolu üzerinden', 'Ankara Çevre Yolu', 'Şehir içi güzergâh'],
  izmir: ['Kordon üzerinden', 'İzmir Çevre Yolu', 'Ankara Caddesi üzerinden'],
  intercity: ['Otoyol güzergâhı', 'Devlet yolu', 'Alternatif güzergâh'],
}

const MANEUVER_CYCLE: Maneuver[] = ['straight', 'slight-right', 'turn-right', 'straight', 'slight-left', 'turn-left', 'merge', 'straight']

const ROAD_NAMES = [
  'Barbaros Bulvarı',
  'Bağdat Caddesi',
  'Büyükdere Caddesi',
  'Atatürk Bulvarı',
  'Cumhuriyet Caddesi',
  'Sahil Yolu',
]

/**
 * API anahtarı olmadığında devreye giren deterministik ama gerçekçi servis.
 * Mesafe haversine × yol katsayısı; süre saat-bazlı trafik profiliyle ölçeklenir.
 */
export class MockRoutingService implements RoutingService {
  private readonly clock: MockClock

  constructor(clock?: Partial<MockClock>) {
    this.clock = {
      now: clock?.now ?? (() => new Date()),
      latencyMs: clock?.latencyMs ?? 450,
    }
  }

  async autocomplete(query: string): Promise<Place[]> {
    await sleep(Math.min(this.clock.latencyMs, 120))
    return searchKnownPlaces(query)
  }

  async reverseGeocode(latLng: LatLng): Promise<Place> {
    await sleep(Math.min(this.clock.latencyMs, 80))
    const known = nearestKnownPlace(latLng)
    if (!known) return placeFromLatLng(latLng)
    return placeFromLatLng(latLng, {
      id: `map-${known.id}`,
      name: known.name,
      address: known.address,
      kind: known.kind,
    })
  }

  async computeRoutes(
    origin: Place,
    destination: Place,
    options: ComputeRoutesOptions,
  ): Promise<RouteAlternative[]> {
    await sleep(this.clock.latencyMs)
    if (!origin.latLng || !destination.latLng) {
      throw new Error('Konum çözümlenemedi')
    }
    const straight = haversineMeters(origin.latLng, destination.latLng)
    if (straight < 50) {
      throw new Error('ROUTE_NOT_FOUND')
    }

    const mode = MODE_PROFILE[options.travelMode] ?? MODE_PROFILE.drive!
    const at = options.departureTime ?? this.clock.now()
    const profile = trafficProfile(at)
    const departureTime = at.toISOString()

    const sameRegion = regionOf(origin.latLng) === regionOf(destination.latLng)
    const region: Region = sameRegion ? regionOf(origin.latLng) : 'intercity'
    const summaries = SUMMARIES[region]

    // uzun mesafede 3 alternatif, kısa mesafede 2
    const count = straight > 2500 ? 3 : 2
    const roadFactors = [1.26, 1.38, 1.52]
    // en hızlı rota en düşük trafik çarpanını alsın diye gecikme çarpanları artan
    const delayFactors = [1, 0.82, 1.12]

    const routes: RouteAlternative[] = []
    for (let i = 0; i < count; i++) {
      const roadFactor = roadFactors[i]!
      const distanceM = Math.round(straight * roadFactor)
      const freeFlowSec = (distanceM / 1000 / mode.kmh) * 3600 + (options.travelMode === 'transit' ? 360 : 0)
      // kaçınma seçenekleri mock'ta küçük cezalar üretir
      const avoidPenalty =
        (options.avoid.highways && i === 1 ? 0.18 : 0) + (options.avoid.tolls ? (i === 1 ? 0.06 : 0) : 0)
      const trafficDelaySec = Math.round(
        freeFlowSec * profile * mode.trafficFactor * delayFactors[i]! * (1 + avoidPenalty),
      )
      const durationSec = Math.round(freeFlowSec * (1 + avoidPenalty)) + trafficDelaySec

      const curvature = 0.1 + i * 0.07
      const path = syntheticPath(origin.latLng, destination.latLng, 40, curvature, 1.4 + i * 0.9)
      const polyline = encodePolyline(path)

      routes.push({
        id: `route-${i}`,
        summary: summaries[i] ?? `Güzergâh ${i + 1}`,
        durationSec,
        distanceM,
        trafficDelaySec,
        polyline,
        steps: buildSteps(origin, destination, distanceM, durationSec, profile, path),
        hasTolls: region === 'intercity' ? i === 0 : i === 1,
        departureTime,
      })
    }

    routes.sort((a, b) => a.durationSec - b.durationSec)
    // sıralama sonrası id'leri normalize et (route-0 her zaman en hızlı)
    routes.forEach((r, i) => {
      r.id = `route-${i}`
    })
    return routes
  }

  async computeDepartureForecast(
    route: RouteAlternative,
    horizonMinutes: number,
    stepMinutes: number,
    start?: Date,
    travelMode?: TravelMode,
    _sample?: ForecastSampleContext,
  ): Promise<DepartureForecast[]> {
    await sleep(Math.min(this.clock.latencyMs, 200))
    const measuredAt = route.departureTime ? new Date(route.departureTime) : this.clock.now()
    if (start && (!travelMode || travelMode === 'drive')) {
      return forecastDurationsAround(
        route.durationSec,
        route.trafficDelaySec,
        measuredAt,
        start,
        horizonMinutes,
        stepMinutes,
      )
    }
    return forecastDurations(route.durationSec, route.trafficDelaySec, start ?? measuredAt, horizonMinutes, stepMinutes)
  }
}

function trafficLevel(profile: number, jitter: number): TrafficLevel {
  const v = profile + jitter
  if (v > 0.62) return 'heavy'
  if (v > 0.34) return 'moderate'
  return 'free'
}

function buildSteps(
  origin: Place,
  destination: Place,
  distanceM: number,
  durationSec: number,
  profile: number,
  path: LatLng[],
): RouteStep[] {
  const midCount = distanceM > 20000 ? 5 : 4
  const steps: RouteStep[] = []
  const sampleAt = (t: number): LatLng => {
    const idx = Math.min(path.length - 1, Math.max(0, Math.round(t * (path.length - 1))))
    return path[idx]!
  }

  steps.push({
    instruction: `${origin.name} noktasından yola çık`,
    distanceM: 0,
    durationSec: 0,
    maneuver: 'depart',
    traffic: trafficLevel(profile, -0.1),
    latLng: sampleAt(0),
  })

  let remaining = distanceM
  for (let i = 0; i < midCount; i++) {
    const seg = Math.round(distanceM / (midCount + 1))
    remaining -= seg
    const maneuver = MANEUVER_CYCLE[i % MANEUVER_CYCLE.length]!
    const road = ROAD_NAMES[(i * 2 + (distanceM % 3)) % ROAD_NAMES.length]!
    const instruction =
      maneuver === 'straight'
        ? `${road} üzerinde devam et`
        : maneuver === 'merge'
          ? `${road} yönüne katıl`
          : `${road} yönüne ${maneuver.includes('left') ? 'sola' : 'sağa'}${maneuver.startsWith('slight') ? ' hafif' : ''} dön`
    steps.push({
      instruction,
      distanceM: seg,
      durationSec: Math.round(durationSec / (midCount + 1)),
      maneuver,
      traffic: trafficLevel(profile, ((i % 3) - 1) * 0.18),
      latLng: sampleAt((i + 1) / (midCount + 1)),
    })
  }

  steps.push({
    instruction: `${destination.name} noktasına var`,
    distanceM: Math.max(0, remaining),
    durationSec: Math.round(durationSec / (midCount + 1)),
    maneuver: 'arrive',
    traffic: 'free',
    latLng: sampleAt(1),
  })
  return steps
}

// decodePolyline re-export (test kolaylığı)
export { decodePolyline }
