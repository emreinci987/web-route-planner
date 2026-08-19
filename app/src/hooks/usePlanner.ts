import { useCallback, useMemo, useReducer, useRef, useState } from 'react'
import { initialPlannerState, plannerReducer } from '@/lib/plannerReducer'
import { getRoutingService } from '@/lib/routing/RoutingService'
import type { RoutingService } from '@/lib/routing/RoutingService'
import { findBestDeparture } from '@/lib/predict/trafficModel'
import type {
  AvoidOptions,
  DepartureForecast,
  Place,
  RouteAlternative,
  TravelMode,
} from '@/lib/types'

export const FORECAST_HORIZON_MIN = 120
export const FORECAST_STEP_MIN = 5

/** Planlanan çıkış saati penceresi: anchor ±3 sa, 15 dk adım */
export const PLANNED_WINDOW_BEFORE_MIN = 180
export const PLANNED_WINDOW_AFTER_MIN = 180
export const PLANNED_WINDOW_STEP_MIN = 15

interface ForecastWindow {
  start: Date
  horizonMin: number
  stepMin: number
  travelMode?: TravelMode
}

function windowForPlanned(date: Date | null, travelMode?: TravelMode): ForecastWindow | undefined {
  if (!date) return undefined
  return {
    start: new Date(date.getTime() - PLANNED_WINDOW_BEFORE_MIN * 60_000),
    horizonMin: PLANNED_WINDOW_BEFORE_MIN + PLANNED_WINDOW_AFTER_MIN,
    stepMin: PLANNED_WINDOW_STEP_MIN,
    travelMode,
  }
}

const ROUTE_NOT_FOUND_MSG = 'Bu iki nokta arasında rota hesaplanamadı. Farklı bir ulaşım modu dene.'
const GENERIC_ERROR_MSG = 'Harita servisine ulaşılamadı. Tekrar dene.'

function toErrorMessage(err: unknown): string {
  // gerçek hata kullanıcıya genel mesaj gösterilirken kaybolmasın
  console.error('[usePlanner] servis hatası:', err)
  if (err instanceof Error && err.message === 'ROUTE_NOT_FOUND') return ROUTE_NOT_FOUND_MSG
  return GENERIC_ERROR_MSG
}

export interface UsePlannerOptions {
  /** Testlerde enjeksiyon için; varsayılan getRoutingService() */
  service?: RoutingService
}

/**
 * Planner state machine'i servis çağrılarına bağlayan hook.
 * Reducer saf (plannerReducer.ts) — async akış ve yarış koruması burada.
 */
export function usePlanner(options?: UsePlannerOptions) {
  const [state, dispatch] = useReducer(plannerReducer, initialPlannerState)
  const service = useMemo(() => options?.service ?? getRoutingService(), [options?.service])
  // yarış durumu koruması: yalnızca en son istek dispatch eder
  const requestSeq = useRef(0)
  // kullanıcının planladığı çıkış saati (null → "şimdi" modu)
  const [plannedDeparture, setPlannedDepartureState] = useState<Date | null>(null)

  const setOrigin = useCallback((place: Place | null) => dispatch({ type: 'set-origin', place }), [])
  const setDestination = useCallback(
    (place: Place | null) => dispatch({ type: 'set-destination', place }),
    [],
  )
  const swapLocations = useCallback(() => dispatch({ type: 'swap-locations' }), [])
  const dismissError = useCallback(() => dispatch({ type: 'dismiss-error' }), [])
  const reset = useCallback(() => dispatch({ type: 'reset' }), [])
  const setAvoid = useCallback((avoid: Partial<AvoidOptions>) => dispatch({ type: 'set-avoid', avoid }), [])

  const runForecast = useCallback(
    async (
      routeId: string,
      seq: number,
      routes: RouteAlternative[],
      window?: ForecastWindow,
      places?: { origin: Place; destination: Place },
    ) => {
      const route = routes.find((r) => r.id === routeId)
      if (!route) return
      try {
        const origin = places?.origin ?? state.origin
        const destination = places?.destination ?? state.destination
        const list = await service.computeDepartureForecast(
          route,
          window?.horizonMin ?? FORECAST_HORIZON_MIN,
          window?.stepMin ?? FORECAST_STEP_MIN,
          window?.start,
          window?.travelMode ?? state.travelMode,
          origin && destination ? { origin, destination, avoid: state.avoid } : undefined,
        )
        if (seq !== requestSeq.current) return
        // planlı pencerede öneriyi panel anchor-bazlı işaretler (findBestDepartureAround);
        // şimdi modunda burada işaretle
        const marked: DepartureForecast[] = window
          ? list
          : (() => {
              try {
                const rec = findBestDeparture(list)
                return list.map((f) =>
                  f.time === rec.best.time && rec.savingSec > 0 ? { ...f, isRecommended: true } : f,
                )
              } catch {
                return list
              }
            })()
        dispatch({ type: 'forecast-success', routeId, forecasts: marked })
      } catch (err) {
        if (seq !== requestSeq.current) return
        dispatch({ type: 'forecast-failure', message: toErrorMessage(err) })
      }
    },
    [service, state.origin, state.destination, state.avoid, state.travelMode],
  )

  /**
   * Ortak arama akışı: koordinatı çöz → rotaları hesapla → forecast başlat.
   * search() ve setTravelMode() bunu kullanır — mod değişiminde de çözüm gerekli
   * (Google tahminleri seçim anında latLng'sizdir).
   */
  const runSearch = useCallback(
    async (
      originInput: Place,
      destinationInput: Place,
      mode: TravelMode,
      seq: number,
      departure: Date | null = plannedDeparture,
    ) => {
      dispatch({ type: 'search-start' })
      try {
        // latLng'siz yerleri (Google tahminleri) önce çöz
        const [origin, destination] = await Promise.all([
          originInput.latLng ? originInput : service.resolvePlace?.(originInput) ?? originInput,
          destinationInput.latLng
            ? destinationInput
            : service.resolvePlace?.(destinationInput) ?? destinationInput,
        ])
        const routes = await service.computeRoutes(origin, destination, {
          travelMode: mode,
          avoid: state.avoid,
          departureTime: departure ?? undefined,
        })
        if (seq !== requestSeq.current) return
        // çözülmüş koordinatları state'e yaz — sonraki mod değişimleri hazır okusun
        dispatch({ type: 'places-resolved', origin, destination })
        dispatch({ type: 'search-success', routes, updatedAt: Date.now() })
        const first = routes[0]
        if (first) {
          void runForecast(first.id, seq, routes, windowForPlanned(departure, mode), {
            origin,
            destination,
          })
        }
      } catch (err) {
        if (seq !== requestSeq.current) return
        dispatch({ type: 'search-failure', message: toErrorMessage(err) })
      }
    },
    [service, state.avoid, runForecast, plannedDeparture],
  )

  /** Planlanan çıkış saatini ayarla/temizle — rotaları o anın trafiğiyle yeniden çeker */
  const setPlannedDeparture = useCallback(
    (date: Date | null) => {
      setPlannedDepartureState(date)
      if (!state.origin || !state.destination) return
      const seq = ++requestSeq.current
      void runSearch(state.origin, state.destination, state.travelMode, seq, date)
    },
    [state.origin, state.destination, state.travelMode, runSearch],
  )

  /**
   * Rota araması. places verilirse o noktalarla (hızlı chip / geçmiş akışı,
   * reducer state'i henüz güncellenmeden) arar; yoksa state'teki noktaları kullanır.
   */
  const search = useCallback(
    async (places?: { origin: Place; destination: Place }) => {
      const originInput = places?.origin ?? state.origin
      const destinationInput = places?.destination ?? state.destination
      if (!originInput || !destinationInput) return
      const seq = ++requestSeq.current
      await runSearch(originInput, destinationInput, state.travelMode, seq)
    },
    [state.origin, state.destination, state.travelMode, runSearch],
  )

  const selectRoute = useCallback(
    (routeId: string) => {
      dispatch({ type: 'select-route', routeId })
      // forecast yoksa / başka rotaya aitse yeniden hesapla
      if (state.forecastRouteId !== routeId) {
        const seq = ++requestSeq.current
        void runForecast(routeId, seq, state.routes, windowForPlanned(plannedDeparture, state.travelMode))
      }
    },
    [state.forecastRouteId, state.routes, state.travelMode, runForecast, plannedDeparture],
  )

  /** Mod değişimi: reducer sonuçları sıfırlar; iki nokta doluysa otomatik yeniden ara */
  const setTravelMode = useCallback(
    (mode: TravelMode) => {
      dispatch({ type: 'set-travel-mode', mode })
      if (state.origin && state.destination) {
        // reducer sonuçları temizledi — yeni modla yeniden hesapla
        const seq = ++requestSeq.current
        void runSearch(state.origin, state.destination, mode, seq)
      }
    },
    [state.origin, state.destination, runSearch],
  )

  const autocomplete = useCallback((query: string) => service.autocomplete(query), [service])

  return {
    state,
    service,
    autocomplete,
    plannedDeparture,
    setPlannedDeparture,
    setOrigin,
    setDestination,
    swapLocations,
    setTravelMode,
    setAvoid,
    search,
    selectRoute,
    dismissError,
    reset,
  }
}
