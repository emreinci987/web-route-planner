/** Yüklenme durumu skeleton'ları — shimmer gradyanı index.css'te (.skeleton-shimmer) */

function Bone({ className }: { className: string }) {
  return <div className={`skeleton-shimmer rounded-lg bg-ink-800 ${className}`} />
}

export function RouteCardSkeleton() {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900 p-5">
      <div className="flex items-center justify-between">
        <Bone className="h-4 w-32" />
        <Bone className="h-3 w-3 rounded-full" />
      </div>
      <div className="mt-4 flex items-end gap-3">
        <Bone className="h-9 w-20" />
        <Bone className="h-4 w-16" />
        <Bone className="h-5 w-20 rounded-full" />
      </div>
      <Bone className="mt-4 h-8 w-full" />
    </div>
  )
}

export function DeparturePanelSkeleton() {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-800 p-5">
      <Bone className="h-10 w-full rounded-xl" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Bone className="h-20 w-full rounded-xl" />
        <Bone className="h-20 w-full rounded-xl" />
      </div>
      {/* chart çerçevesi + eksen çizgileri */}
      <div className="relative mt-4 h-48 w-full rounded-xl border border-ink-700/60">
        <div className="absolute inset-x-4 top-1/4 border-t border-ink-700/50" />
        <div className="absolute inset-x-4 top-2/4 border-t border-ink-700/50" />
        <div className="absolute inset-x-4 top-3/4 border-t border-ink-700/50" />
      </div>
    </div>
  )
}

export function ResultsSkeleton() {
  return (
    <div className="mt-6 space-y-3" aria-busy="true" aria-label="Rotalar yükleniyor">
      <Bone className="h-4 w-40" />
      <RouteCardSkeleton />
      <RouteCardSkeleton />
      <RouteCardSkeleton />
      <DeparturePanelSkeleton />
    </div>
  )
}
