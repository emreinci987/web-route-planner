import type {
  AvoidOptions,
  DepartureForecast,
  Place,
  PlannerState,
  RouteAlternative,
  TravelMode,
} from './types'

/**
 * Planner state machine — saf reducer, IO yok (unit test hedefi).
 *
 * Durum akışı:
 *   idle → locations-set → routes-loading → routes-ready → forecast-ready
 *   hata: routes-loading → error · forecast hatası → routes-ready (error alanı dolu)
 */

export const initialPlannerState: PlannerState = {
  status: 'idle',
  origin: null,
  destination: null,
  travelMode: 'drive',
  avoid: { tolls: false, highways: false, ferries: false },
  routes: [],
  selectedRouteId: null,
  forecasts: [],
  forecastRouteId: null,
  error: null,
  updatedAt: null,
}

export type PlannerAction =
  | { type: 'set-origin'; place: Place | null }
  | { type: 'set-destination'; place: Place | null }
  | { type: 'swap-locations' }
  | { type: 'set-travel-mode'; mode: TravelMode }
  | { type: 'set-avoid'; avoid: Partial<AvoidOptions> }
  | { type: 'search-start' }
  | { type: 'search-success'; routes: RouteAlternative[]; updatedAt: number }
  | { type: 'search-failure'; message: string }
  /** resolvePlace ile koordinatı çözülmüş noktaları state'e yazar (sonuçları temizlemeden) */
  | { type: 'places-resolved'; origin: Place; destination: Place }
  | { type: 'select-route'; routeId: string }
  | { type: 'forecast-success'; routeId: string; forecasts: DepartureForecast[] }
  | { type: 'forecast-failure'; message: string }
  | { type: 'dismiss-error' }
  | { type: 'reset' }

/** Yer değişince sonuçlar geçersiz sayılır */
function withClearedResults(state: PlannerState): PlannerState {
  return {
    ...state,
    routes: [],
    selectedRouteId: null,
    forecasts: [],
    forecastRouteId: null,
    updatedAt: null,
  }
}

function locationStatus(origin: Place | null, destination: Place | null): PlannerState['status'] {
  return origin && destination ? 'locations-set' : 'idle'
}

export function plannerReducer(state: PlannerState, action: PlannerAction): PlannerState {
  switch (action.type) {
    case 'set-origin': {
      const next = withClearedResults({ ...state, origin: action.place, error: null })
      return { ...next, status: locationStatus(next.origin, next.destination) }
    }
    case 'set-destination': {
      const next = withClearedResults({ ...state, destination: action.place, error: null })
      return { ...next, status: locationStatus(next.origin, next.destination) }
    }
    case 'swap-locations': {
      const next = withClearedResults({
        ...state,
        origin: state.destination,
        destination: state.origin,
        error: null,
      })
      return { ...next, status: locationStatus(next.origin, next.destination) }
    }
    case 'set-travel-mode': {
      if (action.mode === state.travelMode) return state
      const next = withClearedResults({ ...state, travelMode: action.mode })
      return { ...next, status: locationStatus(next.origin, next.destination) }
    }
    case 'set-avoid':
      return { ...state, avoid: { ...state.avoid, ...action.avoid } }
    case 'search-start':
      if (!state.origin || !state.destination) return state
      return { ...state, status: 'routes-loading', error: null, forecasts: [], forecastRouteId: null }
    case 'search-success': {
      const first = action.routes[0]
      return {
        ...state,
        status: 'routes-ready',
        routes: action.routes,
        selectedRouteId: first ? first.id : null,
        forecasts: [],
        forecastRouteId: null,
        error: null,
        updatedAt: action.updatedAt,
      }
    }
    case 'search-failure':
      return {
        ...state,
        status: 'error',
        routes: [],
        selectedRouteId: null,
        forecasts: [],
        forecastRouteId: null,
        error: action.message,
      }
    case 'places-resolved':
      // mod değişimi gibi yeniden-arama akışları koordinatı state'ten okur;
      // seçim metnini/kimliği koruyup sadece koordinatı tazele
      return { ...state, origin: action.origin, destination: action.destination }
    case 'select-route': {
      if (!state.routes.some((r) => r.id === action.routeId)) return state
      const forecastValid = state.forecastRouteId === action.routeId
      return {
        ...state,
        selectedRouteId: action.routeId,
        // başka rotaya geçildiyse eski forecast geçersiz
        forecasts: forecastValid ? state.forecasts : [],
        forecastRouteId: forecastValid ? state.forecastRouteId : null,
        status: forecastValid ? state.status : 'routes-ready',
      }
    }
    case 'forecast-success':
      return {
        ...state,
        status: 'forecast-ready',
        forecasts: action.forecasts,
        forecastRouteId: action.routeId,
      }
    case 'forecast-failure':
      // rota verisi korunur; kullanıcı toast ile bilgilendirilir
      return { ...state, status: 'routes-ready', error: action.message }
    case 'dismiss-error':
      return { ...state, error: null }
    case 'reset':
      return initialPlannerState
    default:
      return state
  }
}
