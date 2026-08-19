/** HTG planner çekirdek tipleri — saf veri, IO yok */

export interface LatLng {
  lat: number
  lng: number
}

export type PlaceKind = 'address' | 'business' | 'neighborhood' | 'transit' | 'airport' | 'current-location'

export interface Place {
  id: string
  /** Kısa ad — "Kadıköy" */
  name: string
  /** Uzun adres — "Caferağa, Kadıköy/İstanbul" */
  address: string
  /** Google Places tahminlerinde seçim anına kadar null olabilir (resolvePlace ile çözülür) */
  latLng: LatLng | null
  kind: PlaceKind
}

export type TravelMode = 'drive' | 'walk' | 'bicycle' | 'transit'

export type TrafficLevel = 'free' | 'moderate' | 'heavy'

export type Maneuver =
  | 'depart'
  | 'straight'
  | 'turn-left'
  | 'turn-right'
  | 'slight-left'
  | 'slight-right'
  | 'merge'
  | 'roundabout'
  | 'ferry'
  | 'arrive'

export interface RouteStep {
  instruction: string
  distanceM: number
  durationSec: number
  maneuver: Maneuver
  traffic: TrafficLevel
  /** Segmentin temsili noktası (haritaya fly-to için) */
  latLng: LatLng
}

export interface RouteAlternative {
  id: string
  /** "D-100 üzerinden" */
  summary: string
  durationSec: number
  distanceM: number
  /** Trafiğin eklediği gecikme (sn) — 0 ise "akıcı" */
  trafficDelaySec: number
  /** Google encoded polyline */
  polyline: string
  steps: RouteStep[]
  hasTolls: boolean
  /** Bu sürenin hesaplandığı kalkış anı (ISO) — tahmin modelinin ölçüm referansı */
  departureTime?: string
}

export interface DepartureForecast {
  /** ISO zaman damgası (kalkış anı) */
  time: string
  predictedDurationSec: number
  isRecommended: boolean
}

export interface AvoidOptions {
  tolls: boolean
  highways: boolean
  ferries: boolean
}

export type PlannerStatus =
  | 'idle'
  | 'locations-set'
  | 'routes-loading'
  | 'routes-ready'
  | 'forecast-ready'
  | 'error'

export interface PlannerState {
  status: PlannerStatus
  origin: Place | null
  destination: Place | null
  travelMode: TravelMode
  avoid: AvoidOptions
  routes: RouteAlternative[]
  selectedRouteId: string | null
  forecasts: DepartureForecast[]
  /** Forecast'un ait olduğu rota — rota değişince geçersiz sayılır */
  forecastRouteId: string | null
  /** Kullanıcıya toast ile gösterilecek hata/bilgi mesajı */
  error: string | null
  /** Son rota güncelleme zamanı (ms epoch) */
  updatedAt: number | null
}
