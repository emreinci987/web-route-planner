import type {
  AvoidOptions,
  DepartureForecast,
  LatLng,
  Place,
  RouteAlternative,
  TravelMode,
} from '../types'

export interface ComputeRoutesOptions {
  travelMode: TravelMode
  avoid: AvoidOptions
  /** Planlanan kalkış; yoksa servis "şimdi" kullanır */
  departureTime?: Date
}

/** 30 dk Google süre örnekleri için iş/ev bağlamı */
export interface ForecastSampleContext {
  origin: Place
  destination: Place
  avoid: AvoidOptions
}

/**
 * Rota servisi sözleşmesi. İki implementasyon:
 * - GoogleRoutingService (VITE_GOOGLE_MAPS_API_KEY varsa)
 * - MockRoutingService (anahtar yoksa, deterministik)
 */
export interface RoutingService {
  /** Yazarken yer önerileri */
  autocomplete(query: string): Promise<Place[]>
  /** İki nokta arasında alternatif rotalar (trafikli sürelerle) */
  computeRoutes(
    origin: Place,
    destination: Place,
    options: ComputeRoutesOptions,
  ): Promise<RouteAlternative[]>
  /** Seçili rota için kalkış-zamanı tahmin serisi (start: serinin ilk noktası; yoksa şimdi) */
  computeDepartureForecast(
    route: RouteAlternative,
    horizonMinutes: number,
    stepMinutes: number,
    start?: Date,
    travelMode?: TravelMode,
    sample?: ForecastSampleContext,
  ): Promise<DepartureForecast[]>
  /** latLng'i olmayan yeri (Google tahmini) koordinatına çözer — opsiyonel */
  resolvePlace?(place: Place): Promise<Place>
  /** Harita tıklaması / sürükleme → yer (adres veya koordinat etiketi) */
  reverseGeocode(latLng: LatLng): Promise<Place>
}

export { MockRoutingService } from './MockRoutingService'
export { GoogleRoutingService } from './GoogleRoutingService'

import { MockRoutingService } from './MockRoutingService'
import { GoogleRoutingService } from './GoogleRoutingService'

export const GOOGLE_MAPS_API_KEY: string = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '') as string
export const GOOGLE_MAPS_MAP_ID: string = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID ?? '') as string
/**
 * Opsiyonel: "Hybrid" tabanlı vector Map ID. Cloud Console → Map Styles →
 * "Hybrid" template ile üretilmiş olmalı. Set edilirse Uydu modu photorealistic
 * 3D olur; set edilmezse Uydu butonu devre dışı kalır.
 */
export const GOOGLE_MAPS_SATELLITE_MAP_ID: string = (
  import.meta.env.VITE_GOOGLE_MAPS_MAP_ID_SATELLITE ?? ''
) as string

export const hasGoogleMapsKey = GOOGLE_MAPS_API_KEY.length > 0

let singleton: RoutingService | null = null

/** API anahtarı varsa Google, yoksa Mock servisi döner (singleton) */
export function getRoutingService(): RoutingService {
  if (!singleton) {
    singleton = hasGoogleMapsKey ? new GoogleRoutingService() : new MockRoutingService()
  }
  return singleton
}
