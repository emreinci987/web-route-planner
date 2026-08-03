import { useCallback, useMemo, useReducer, useRef } from 'react'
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

const ROUTE_NOT_FOUND_MSG = 'Bu iki nokta arasında rota hesaplanamadı. Farklı bir ulaşım modu dene.'
const GENERIC_ERROR_MSG = 'Harita servisine ulaşılamadı. Tekrar dene.'

function toErrorMessage(err: unknown): string {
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
    async (routeId: string, seq: number, routes: RouteAlternative[]) => {
      const route = routes.find((r) => r.id === routeId)
      if (!route) return
      try {
        const list = await service.computeDepartureForecast(route, FORECAST_HORIZON_MIN, FORECAST_STEP_MIN)
        if (seq !== requestSeq.current) return
        // en iyi kalkışı işaretle
        const marked: DepartureForecast[] = (() => {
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
    [service],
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
        travelMode: state.travelMode,
        avoid: state.avoid,
      })
      if (seq !== requestSeq.current) return
      dispatch({ type: 'search-success', routes, updatedAt: Date.now() })
      const first = routes[0]
      if (first) void runForecast(first.id, seq, routes)
    } catch (err) {
      if (seq !== requestSeq.current) return
      dispatch({ type: 'search-failure', message: toErrorMessage(err) })
    }
  }, [state.origin, state.destination, state.travelMode, state.avoid, service, runForecast])

  const selectRoute = useCallback(
    (routeId: string) => {
      dispatch({ type: 'select-route', routeId })
      // forecast yoksa / başka rotaya aitse yeniden hesapla
      if (state.forecastRouteId !== routeId) {
        const seq = ++requestSeq.current
        void runForecast(routeId, seq, state.routes)
      }
    },
    [state.forecastRouteId, state.routes, runForecast],
  )

  /** Mod değişimi: reducer sonuçları sıfırlar; iki nokta doluysa otomatik yeniden ara */
  const setTravelMode = useCallback(
    (mode: TravelMode) => {
      dispatch({ type: 'set-travel-mode', mode })
      if (state.origin && state.destination) {
        // reducer sonuçları temizledi — yeni modla yeniden hesapla
        const seq = ++requestSeq.current
        dispatch({ type: 'search-start' })
        void (async () => {
          try {
            const routes = await service.computeRoutes(state.origin!, state.destination!, {
              travelMode: mode,
              avoid: state.avoid,
            })
            if (seq !== requestSeq.current) return
            dispatch({ type: 'search-success', routes, updatedAt: Date.now() })
            const first = routes[0]
            if (first) void runForecast(first.id, seq, routes)
          } catch (err) {
            if (seq !== requestSeq.current) return
            dispatch({ type: 'search-failure', message: toErrorMessage(err) })
          }
        })()
      }
    },
    [state.origin, state.destination, state.avoid, service, runForecast],
  )

  const autocomplete = useCallback((query: string) => service.autocomplete(query), [service])

  return {
    state,
    service,
    autocomplete,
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
