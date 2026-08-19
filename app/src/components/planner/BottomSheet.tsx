import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, type PanInfo } from 'framer-motion'
import { useReducedMotion } from '@/hooks/use-reduced-motion'

const SNAPS = [
  { name: 'collapsed', height: 72 },
  { name: 'half', vh: 0.55 },
  { name: 'full', vh: 0.92 },
] as const

function snapHeights(): number[] {
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  return [SNAPS[0].height, vh * 0.55, vh * 0.92]
}

/**
 * Mobil bottom sheet — 3 snap noktası (collapsed 72px / half 55vh / full 92vh),
 * drag handle ile. Framer Motion drag + spring (stiffness 300 damping 30).
 */
export default function BottomSheet({
  children,
  summary,
  collapsed,
}: {
  children: ReactNode
  summary: ReactNode
  collapsed?: boolean
}) {
  const reduced = useReducedMotion()
  const [snapIdx, setSnapIdx] = useState(0)
  const heights = snapHeights()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (collapsed) setSnapIdx(0)
  }, [collapsed])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const el = containerRef.current
    if (!el) return
    const current = el.getBoundingClientRect().height
    // hızla flick yukarı/aşağı
    let target = snapIdx
    if (info.velocity.y < -400) target = Math.min(SNAPS.length - 1, snapIdx + 1)
    else if (info.velocity.y > 400) target = Math.max(0, snapIdx - 1)
    else {
      let best = 0
      let bd = Infinity
      heights.forEach((h, i) => {
        const d = Math.abs(h - current)
        if (d < bd) {
          bd = d
          best = i
        }
      })
      target = best
    }
    setSnapIdx(target)
  }

  return (
    <motion.div
      ref={containerRef}
      className="absolute inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden rounded-t-2xl border-t border-ink-700 bg-ink-900 shadow-[0_-8px_40px_rgba(0,0,0,0.5)] lg:hidden"
      initial={false}
      animate={{ height: heights[snapIdx]! }}
      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={0.12}
      onDragEnd={onDragEnd}
    >
      {/* drag handle */}
      <button
        type="button"
        className="flex w-full shrink-0 cursor-grab flex-col items-center pb-1 pt-2 active:cursor-grabbing"
        aria-label={snapIdx === SNAPS.length - 1 ? 'Paneli küçült' : 'Paneli büyüt'}
        onClick={() => setSnapIdx((i) => (i === SNAPS.length - 1 ? 0 : i + 1))}
      >
        <span className="h-1.5 w-10 rounded-full bg-ink-700" />
      </button>
      {snapIdx === 0 && <div className="shrink-0 px-4 pb-2">{summary}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6" style={{ overscrollBehavior: 'contain' }}>
        {children}
      </div>
    </motion.div>
  )
}
