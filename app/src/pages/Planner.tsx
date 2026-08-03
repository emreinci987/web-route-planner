import { useCallback, useEffect, useState } from 'react'
import AppHeader from '@/components/planner/AppHeader'
import BottomSheet from '@/components/planner/BottomSheet'
import MapView from '@/components/planner/MapView'
import PlannerPanel from '@/components/planner/PlannerPanel'
import PlannerToast from '@/components/planner/PlannerToast'
import { usePlanner } from '@/hooks/usePlanner'
import { pushRecentRoute } from '@/lib/recentSearches'
import { formatDuration } from '@/lib/format'
import type { LatLng, Place } from '@/lib/types'

/**
 * /planla — Rota Planlayıcı (app-shell).
 * lg+ : 480px sol panel + harita split-view · lg altı: tam ekran harita + bottom sheet.
 * Layout Lenis'i bu rotada zaten kapatıyor; gövde scroll'unu da burada kilitleriz.
 */
export default function Planner() {
  const planner = usePlanner()
  const { state } = planner
  const [hoveredRouteId, setHoveredRouteId] = useState<string | null>(null)
  const [focusPoint, setFocusPoint] = useState<{ latLng: LatLng; nonce: number } | null>(null)

  // app-shell: sayfa seviyesinde scroll'u kilitle
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const onFocusStep = useCallback((latLng: LatLng) => {
    setFocusPoint((f) => ({ latLng, nonce: (f?.nonce ?? 0) + 1 }))
  }, [])

  const onPickRecent = useCallback(
    (origin: Place, destination: Place) => {
      planner.setOrigin(origin)
      planner.setDestination(destination)
      pushRecentRoute(origin, destination)
      void planner.search({ origin, destination })
    },
    [planner],
  )

  const onSelectRoute = useCallback(
    (routeId: string) => {
      planner.selectRoute(routeId)
    },
    [planner],
  )

  const selectedRoute = state.routes.find((r) => r.id === state.selectedRouteId)

  const sheetSummary = (
    <div className="flex items-center justify-between text-[13px]">
      <span className="truncate text-mist">
        {state.origin && state.destination
          ? `${state.origin.name} → ${state.destination.name}`
          : 'Nereden nereye?'}
      </span>
      {selectedRoute && (
        <span className="tabular ml-2 shrink-0 font-mono text-cyan">
          {formatDuration(selectedRoute.durationSec)}
        </span>
      )}
    </div>
  )

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-ink-950">
      <AppHeader
        origin={state.origin}
        destination={state.destination}
        travelMode={state.travelMode}
        avoid={state.avoid}
        onModeChange={planner.setTravelMode}
        onAvoidChange={planner.setAvoid}
        onPickRecent={onPickRecent}
      />

      <div className="relative flex min-h-0 flex-1">
        {/* sol panel — desktop */}
        <aside className="hidden w-[480px] shrink-0 overflow-y-auto border-r border-ink-700 bg-ink-900 px-5 py-5 lg:block">
          <PlannerPanel
            planner={planner}
            onHoverRoute={setHoveredRouteId}
            hoveredRouteId={hoveredRouteId}
            onFocusStep={onFocusStep}
          />
        </aside>

        {/* harita */}
        <div className="relative min-w-0 flex-1">
          <MapView
            origin={state.origin}
            destination={state.destination}
            routes={state.routes}
            selectedRouteId={state.selectedRouteId}
            hoveredRouteId={hoveredRouteId}
            onSelectRoute={onSelectRoute}
            onHoverRoute={setHoveredRouteId}
            focusPoint={focusPoint}
            loading={state.status === 'routes-loading'}
          />
        </div>

        {/* mobil bottom sheet */}
        <BottomSheet summary={sheetSummary}>
          <PlannerPanel
            planner={planner}
            onHoverRoute={setHoveredRouteId}
            hoveredRouteId={hoveredRouteId}
            onFocusStep={onFocusStep}
          />
        </BottomSheet>
      </div>

      <PlannerToast
        message={state.error}
        onDismiss={planner.dismissError}
        onRetry={state.origin && state.destination ? () => void planner.search() : undefined}
      />
    </div>
  )
}
