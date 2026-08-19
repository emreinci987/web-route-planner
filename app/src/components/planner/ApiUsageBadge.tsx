import { useApiUsage } from '@/hooks/useApiUsage'

/** Oturum boyunca sayılan Google / RainViewer fetch sayısı. */
export default function ApiUsageBadge() {
  const total = useApiUsage()
  return (
    <span
      className="whitespace-nowrap tabular-nums rounded-xl border border-ink-700 bg-ink-800 px-2.5 py-1.5 font-mono text-[11px] text-faint"
      aria-live="polite"
      aria-label={`API Calls in Session: ${total}`}
      title="Places, Routes, Weather and radar requests in this browser session"
    >
      API Calls in Session {total}
    </span>
  )
}
