import { useEffect, useState } from 'react'
import { Droplets, Wind } from 'lucide-react'
import type { RoutingService } from '@/lib/routing/RoutingService'
import { getCurrentWeather, isRainy, type CurrentWeather } from '@/lib/weather/weatherService'
import type { Place } from '@/lib/types'
import { cn } from '@/lib/utils'

function usePlaceWeather(place: Place | null, service: RoutingService) {
  // key'li state: seçim değişince effect senkron setState yapmadan
  // eski sonuç "stale" sayılır (render'da key eşleşmesiyle türetilir)
  const [result, setResult] = useState<{
    key: string
    weather: CurrentWeather | null
  } | null>(null)
  const placeKey = place?.id ?? null

  useEffect(() => {
    if (!place || !placeKey) return
    let cancelled = false
    void (async () => {
      const resolved =
        place.latLng != null
          ? place
          : ((await service.resolvePlace?.(place).catch(() => null)) ?? null)
      const w = resolved?.latLng ? await getCurrentWeather(resolved.latLng) : null
      if (!cancelled) setResult({ key: placeKey, weather: w })
    })()
    return () => {
      cancelled = true
    }
  }, [place, placeKey, service])

  return {
    loading: placeKey != null && result?.key !== placeKey,
    weather: result?.key === placeKey ? result.weather : null,
  }
}

function WeatherChip({
  label,
  place,
  weather,
  loading,
}: {
  label: string
  place: Place
  weather: CurrentWeather | null
  loading: boolean
}) {
  if (loading) {
    return <div className="skeleton-shimmer h-9 flex-1 rounded-xl bg-ink-800" aria-hidden="true" />
  }
  if (!weather) return null
  const rainy = isRainy(weather)
  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border px-3 py-2',
        rainy ? 'border-cyan/40 bg-cyan/5' : 'border-ink-700 bg-ink-800',
      )}
      title={`${place.name} — hissedilen ${weather.feelsLikeC}°, nem %${weather.humidityPct}`}
    >
      {weather.iconUrl && (
        <img src={weather.iconUrl} alt="" className="h-7 w-7 shrink-0" loading="lazy" />
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[11px] text-faint">
          {label}: {place.name}
        </div>
        <div className="flex items-center gap-2 text-[13px] font-medium text-paper">
          <span className="text-[15px] font-semibold">{weather.tempC}°</span>
          <span className="truncate">{weather.conditionText}</span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-[11px]">
        <span className={cn('flex items-center gap-1', rainy ? 'text-cyan' : 'text-faint')}>
          <Droplets className="h-3 w-3" />%{weather.precipChance}
        </span>
        <span className="flex items-center gap-1 text-faint">
          <Wind className="h-3 w-3" />
          {weather.windKmh} km/s
        </span>
      </div>
    </div>
  )
}

/** Seçilen başlangıç/varış noktalarının güncel hava durumu şeridi (Weather API) */
export default function WeatherStrip({
  origin,
  destination,
  service,
}: {
  origin: Place | null
  destination: Place | null
  service: RoutingService
}) {
  const o = usePlaceWeather(origin, service)
  const d = usePlaceWeather(destination, service)

  if (!origin && !destination) return null
  if (!o.loading && !d.loading && !o.weather && !d.weather) return null

  return (
    <div className="mt-3 flex gap-2" aria-live="polite">
      {origin && <WeatherChip label="Başlangıç" place={origin} weather={o.weather} loading={o.loading} />}
      {destination && (
        <WeatherChip label="Varış" place={destination} weather={d.weather} loading={d.loading} />
      )}
    </div>
  )
}
