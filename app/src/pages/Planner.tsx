import { useCallback, useEffect, useState } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import AppHeader from '@/components/planner/AppHeader'
import BottomSheet from '@/components/planner/BottomSheet'
import MapView from '@/components/planner/MapView'
import PlannerPanel from '@/components/planner/PlannerPanel'
import PlannerToast from '@/components/planner/PlannerToast'
import { usePlanner } from '@/hooks/usePlanner'
import { pushRecentRoute } from '@/lib/recentSearches'
import { formatDuration } from '@/lib/format'
import type { LatLng, Place } from '@/lib/types'
import type { MapPickTarget } from '@/components/planner/MockMap'

/** lg (1024px) üstü: resizable split-view; altı: tam ekran harita + bottom sheet */
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches,
  )
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setIsDesktop(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

/**
 * /planla — Rota Planlayıcı (app-shell).
 * lg+ : sürüklenebilir ayırıcılı sol panel + harita · lg altı: tam ekran harita + bottom sheet.
 * Layout Lenis'i bu rotada zaten kapatıyor; gövde scroll'unu da burada kilitleriz.
 */
export default function Planner() {
  const planner = usePlanner()
  const { state } = planner
  const [hoveredRouteId, setHoveredRouteId] = useState<string | null>(null)
  const [focusPoint, setFocusPoint] = useState<{ latLng: LatLng; nonce: number } | null>(null)
  const [pickTarget, setPickTarget] = useState<MapPickTarget | null>(null)
  const isDesktop = useIsDesktop()

  // app-shell: sayfa seviyesinde scroll'u kilitle
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  useEffect(() => {
    if (!pickTarget) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickTarget(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pickTarget])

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

  const applyMapPlace = useCallback(
    async (target: MapPickTarget, latLng: LatLng) => {
      const place = await planner.service.reverseGeocode(latLng)
      if (target === 'origin') planner.setOrigin(place)
      else planner.setDestination(place)
      setPickTarget(null)
    },
    [planner],
  )

  const onPickFromMap = useCallback((target: MapPickTarget) => {
    setPickTarget((cur) => (cur === target ? null : target))
  }, [])

  const onMapPick = useCallback(
    (latLng: LatLng) => {
      if (!pickTarget) return
      void applyMapPlace(pickTarget, latLng)
    },
    [pickTarget, applyMapPlace],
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

  const mapView = (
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
      pickTarget={pickTarget}
      onMapPick={onMapPick}
      onMarkerDrag={applyMapPlace}
      onCancelPick={() => setPickTarget(null)}
      onGoTo={onFocusStep}
      autocomplete={planner.autocomplete}
      resolvePlace={planner.service.resolvePlace?.bind(planner.service)}
    />
  )

  const plannerPanel = (
    <PlannerPanel
      planner={planner}
      onHoverRoute={setHoveredRouteId}
      hoveredRouteId={hoveredRouteId}
      onFocusStep={onFocusStep}
      pickTarget={pickTarget}
      onPickFromMap={onPickFromMap}
    />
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
        {isDesktop ? (
          <Group orientation="horizontal" className="min-h-0 flex-1">
            <Panel
              defaultSize="480px"
              minSize="320px"
              maxSize="70%"
              className="overflow-y-auto bg-ink-900"
            >
              <div className="px-5 py-5" data-testid="planner-panel">
                {plannerPanel}
              </div>
            </Panel>
            <Separator
              className="w-1.5 shrink-0 cursor-col-resize bg-ink-800 transition-colors hover:bg-cyan/50 active:bg-cyan"
              aria-label="Panel ile harita arasındaki ayırıcıyı sürükleyerek genişliği ayarla"
            />
            <Panel minSize="30%" className="relative">
              {mapView}
            </Panel>
          </Group>
        ) : (
          <div className="relative min-w-0 flex-1">{mapView}</div>
        )}

        {/* mobil bottom sheet */}
        <BottomSheet summary={sheetSummary} collapsed={Boolean(pickTarget)}>{plannerPanel}</BottomSheet>
      </div>

      <PlannerToast
        message={state.error}
        onDismiss={planner.dismissError}
        onRetry={state.origin && state.destination ? () => void planner.search() : undefined}
      />
    </div>
  )
}
