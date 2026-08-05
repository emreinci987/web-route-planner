import type { LatLng } from '../types'
import { GOOGLE_MAPS_API_KEY } from '../routing/RoutingService'

export interface CurrentWeather {
  tempC: number
  feelsLikeC: number
  /** Türkçe durum metni — "Parçalı bulutlu" */
  conditionText: string
  /** weatherCondition.type — RAIN, CLEAR, PARTLY_CLOUDY... */
  conditionType: string
  iconUrl: string | null
  /** Yağış ihtimali % (0-100) */
  precipChance: number
  windKmh: number
  humidityPct: number
  isDaytime: boolean
}

interface WeatherApiResponse {
  isDaytime?: boolean
  weatherCondition?: {
    iconBaseUri?: string
    description?: { text?: string }
    type?: string
  }
  temperature?: { degrees?: number }
  feelsLikeTemperature?: { degrees?: number }
  relativeHumidity?: number
  precipitation?: { probability?: { percent?: number } }
  wind?: { speed?: { value?: number } }
  error?: { message?: string; status?: string }
}

/** description.text gelmezse type üzerinden Türkçe fallback */
const TYPE_TR: Record<string, string> = {
  CLEAR: 'Açık',
  MOSTLY_CLEAR: 'Az bulutlu',
  PARTLY_CLOUDY: 'Parçalı bulutlu',
  MOSTLY_CLOUDY: 'Çok bulutlu',
  CLOUDY: 'Kapalı',
  WINDY: 'Rüzgârlı',
  WIND_AND_RAIN: 'Rüzgârlı ve yağmurlu',
  LIGHT_RAIN_SHOWERS: 'Hafif sağanak',
  CHANCE_OF_SHOWERS: 'Sağanak ihtimali',
  SCATTERED_SHOWERS: 'Ara ara sağanak',
  RAIN_SHOWERS: 'Sağanak',
  HEAVY_RAIN_SHOWERS: 'Kuvvetli sağanak',
  LIGHT_TO_MODERATE_RAIN: 'Hafif-orta yağmur',
  MODERATE_TO_HEAVY_RAIN: 'Orta-kuvvetli yağmur',
  RAIN: 'Yağmurlu',
  LIGHT_RAIN: 'Hafif yağmur',
  HEAVY_RAIN: 'Kuvvetli yağmur',
  RAIN_PERIODICALLY_HEAVY: 'Ara ara kuvvetli yağmur',
  LIGHT_SNOW: 'Hafif kar',
  SNOW: 'Karlı',
  HEAVY_SNOW: 'Yoğun kar',
  SNOW_SHOWERS: 'Kar sağanağı',
  THUNDERSTORM: 'Gök gürültülü fırtına',
  THUNDERSHOWER: 'Gök gürültülü sağanak',
  LIGHT_THUNDERSTORM_RAIN: 'Hafif gök gürültülü yağmur',
  SCATTERED_THUNDERSTORMS: 'Ara ara fırtına',
  HEAVY_THUNDERSTORM: 'Kuvvetli fırtına',
  FOG: 'Sisli',
  HAZE: 'Puslu',
  MIST: 'Sisli',
  DUST: 'Tozlu',
  HAIL: 'Dolu',
  SLEET: 'Sulu kar',
  FREEZING_RAIN: 'Dondurucu yağmur',
}

const CACHE_TTL_MS = 10 * 60 * 1000
/** ~1 km ızgara — aynı mahallede tekrar istek atma */
const cellKey = (p: LatLng) => `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`

interface CacheEntry {
  at: number
  weather: CurrentWeather | null
}
const cache = new Map<string, CacheEntry>()
let warnedDisabled = false

/**
 * Seçilen nokta için güncel hava durumu.
 * Weather API kapalıysa / hata olursa null döner (UI kendini gizler) —
 * rota akışını asla bloke etmez.
 */
export async function getCurrentWeather(point: LatLng): Promise<CurrentWeather | null> {
  if (!GOOGLE_MAPS_API_KEY) return null
  const key = cellKey(point)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.weather

  try {
    const url =
      'https://weather.googleapis.com/v1/currentConditions:lookup' +
      `?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}` +
      `&location.latitude=${point.lat}&location.longitude=${point.lng}` +
      '&unitsSystem=METRIC&languageCode=tr'
    const res = await fetch(url)
    const data = (await res.json()) as WeatherApiResponse
    if (!res.ok) {
      if (!warnedDisabled) {
        warnedDisabled = true
        console.warn(
          '[weather] Weather API çağrısı başarısız:',
          data.error?.message ?? res.status,
          '— Cloud Console’da "Weather API" etkin mi kontrol et.',
        )
      }
      cache.set(key, { at: Date.now(), weather: null })
      return null
    }
    const type = data.weatherCondition?.type ?? ''
    const weather: CurrentWeather = {
      tempC: Math.round(data.temperature?.degrees ?? 0),
      feelsLikeC: Math.round(data.feelsLikeTemperature?.degrees ?? 0),
      conditionText: data.weatherCondition?.description?.text || TYPE_TR[type] || '—',
      conditionType: type,
      iconUrl: data.weatherCondition?.iconBaseUri
        ? `${data.weatherCondition.iconBaseUri}.png`
        : null,
      precipChance: Math.round(data.precipitation?.probability?.percent ?? 0),
      windKmh: Math.round(data.wind?.speed?.value ?? 0),
      humidityPct: Math.round(data.relativeHumidity ?? 0),
      isDaytime: data.isDaytime ?? true,
    }
    cache.set(key, { at: Date.now(), weather })
    return weather
  } catch (err) {
    console.warn('[weather] ağ hatası:', err)
    return null
  }
}

/** Yağış sınıfı — UI'da renk/ikon vurgusu için */
export function isRainy(w: CurrentWeather | null | undefined): boolean {
  if (!w) return false
  return (
    w.precipChance >= 40 ||
    /RAIN|SHOWER|THUNDER|HAIL|SLEET|SNOW/.test(w.conditionType)
  )
}

// --- Yağmur radarı (RainViewer ücretsiz tile servisi — anahtar gerektirmez) ---

let radarCache: { at: number; template: string } | null = null

/**
 * En güncel radar taraması için tile URL şablonu döner
 * ("{z}/{x}/{y}" yer tutuculu). RainViewer erişilemezse null.
 */
export async function getRadarTileTemplate(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && radarCache && Date.now() - radarCache.at < CACHE_TTL_MS) {
    return radarCache.template
  }
  try {
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json')
    if (!res.ok) return null
    const data = (await res.json()) as {
      radar?: { past?: { time?: number; path?: string }[] }
    }
    const past = data.radar?.past
    const latest = past?.[past.length - 1]
    const path = latest?.path ?? (latest?.time ? `/v2/radar/${latest.time}` : null)
    if (!path) return null
    const template = `https://tilecache.rainviewer.com${path}/256/{z}/{x}/{y}/2/1_1.png`
    radarCache = { at: Date.now(), template }
    return template
  } catch (err) {
    console.warn('[weather] radar şablonu alınamadı:', err)
    return null
  }
}
