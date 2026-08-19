import { motion } from 'framer-motion'
import { Car, Footprints } from 'lucide-react'
import DeparturePanel from './DeparturePanel'
import EmptyState from './EmptyState'
import LocationForm from './LocationForm'
import RouteList from './RouteList'
import { ResultsSkeleton } from './Skeletons'
import StepsPanel from './StepsPanel'
import WeatherStrip from './WeatherStrip'
import { FORECAST_HORIZON_MIN, FORECAST_STEP_MIN, type usePlanner } from '@/hooks/usePlanner'
import { pushRecentRoute } from '@/lib/recentSearches'
import type { Place, TravelMode } from '@/lib/types'
import type { MapPickTarget } from './MockMap'

const MODE_CHIPS: { key: TravelMode; label: string; icon: typeof Car }[] = [
  { key: 'drive', label: 'Araba', icon: Car },
  { key: 'walk', label: 'Yürüyüş', icon: Footprints },
]

export interface PlannerPanelProps {
  planner: ReturnType<typeof usePlanner>
  onHoverRoute: (routeId: string | null) => void
  hoveredRouteId: string | null
  onFocusStep: (latLng: { lat: number; lng: number }) => void
  pickTarget?: MapPickTarget | null
  onPickFromMap?: (target: MapPickTarget) => void
}

/** Sol panel (desktop) / bottom sheet içeriği (mobil) */
export default function PlannerPanel({
  planner,
  onHoverRoute,
  hoveredRouteId,
  onFocusStep,
  pickTarget = null,
  onPickFromMap,
}: PlannerPanelProps) {
  const { state, autocomplete, setOrigin, setDestination, swapLocations, setTravelMode, search, selectRoute } =
    planner

  const handleSearch = () => {
    if (state.origin && state.destination) pushRecentRoute(state.origin, state.destination)
    void search()
  }

  const handleQuickPair = (origin: Place, destination: Place) => {
    setOrigin(origin)
    setDestination(destination)
    pushRecentRoute(origin, destination)
    // reducer state'i henüz güncellenmedi — noktaları doğrudan geç
    void search({ origin, destination })
  }

  const selectedRoute = state.routes.find((r) => r.id === state.selectedRouteId) ?? null
  const showResults = state.status === 'routes-ready' || state.status === 'forecast-ready'
  const routeNotFound = state.status === 'error' && state.error?.includes('rota hesaplanamadı')

  return (
    <div className="relative">
      {/* noise overlay (çok hafif) */}
      <div className="noise-overlay pointer-events-none absolute inset-0 opacity-[0.04]" aria-hidden="true" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <LocationForm
          origin={state.origin}
          destination={state.destination}
          loading={state.status === 'routes-loading'}
          onOriginChange={setOrigin}
          onDestinationChange={setDestination}
          onSwap={swapLocations}
          onSearch={handleSearch}
          autocomplete={autocomplete}
          pickTarget={pickTarget}
          onPickFromMap={onPickFromMap}
        />
        <WeatherStrip
          origin={state.origin}
          destination={state.destination}
          service={planner.service}
        />
      </motion.div>

      {state.status === 'idle' || state.status === 'locations-set' ? (
        <EmptyState onQuickPair={handleQuickPair} />
      ) : null}

      {state.status === 'routes-loading' && <ResultsSkeleton />}

      {routeNotFound && (
        <div className="mt-6 rounded-xl border border-amber/40 bg-amber/10 p-4">
          <p className="text-[14px] font-medium text-amber">{state.error}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {MODE_CHIPS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTravelMode(key)}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  state.travelMode === key
                    ? 'border-cyan/60 bg-cyan/10 text-cyan'
                    : 'border-ink-700 bg-ink-800 text-mist hover:text-paper'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showResults && (
        <>
          <RouteList
            routes={state.routes}
            selectedRouteId={state.selectedRouteId}
            updatedAt={state.updatedAt}
            onSelect={selectRoute}
            onHover={onHoverRoute}
            hoveredRouteId={hoveredRouteId}
          />
          {state.status === 'forecast-ready' && state.forecasts.length > 1 ? (
            <DeparturePanel
              forecasts={state.forecasts}
              stepMin={FORECAST_STEP_MIN}
              horizonMin={FORECAST_HORIZON_MIN}
              plannedDeparture={planner.plannedDeparture}
              onPlannedDepartureChange={planner.setPlannedDeparture}
            />
          ) : (
            <div className="mt-4 rounded-2xl border border-ink-700 bg-ink-800 p-5">
              <div className="skeleton-shimmer h-10 w-full rounded-xl bg-ink-900" />
              <div className="skeleton-shimmer mt-4 h-48 w-full rounded-xl bg-ink-900" />
            </div>
          )}
          {selectedRoute && state.destination && (
            <StepsPanel
              route={selectedRoute}
              destinationName={state.destination.name}
              onFocusStep={onFocusStep}
            />
          )}
        </>
      )}
    </div>
  )
}
