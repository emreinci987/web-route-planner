import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, RotateCcw, X } from 'lucide-react'

export interface PlannerToastProps {
  message: string | null
  onDismiss: () => void
  onRetry?: () => void
}

/** Hata toast'ı — sağ üst, slide-in, 4.5 sn otomatik kapanış + progress bar */
export default function PlannerToast({ message, onDismiss, onRetry }: PlannerToastProps) {
  useEffect(() => {
    if (!message) return
    const t = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(t)
  }, [message, onDismiss])

  return (
    <div className="pointer-events-none fixed right-4 top-[4.5rem] z-50 w-80 max-w-[calc(100vw-2rem)]">
      <AnimatePresence>
        {message && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto overflow-hidden rounded-xl border border-red/50 bg-ink-900 shadow-2xl"
          >
            <div className="flex items-start gap-3 p-4">
              <AlertTriangle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-red" />
              <p className="flex-1 text-[13px] leading-snug text-paper">{message}</p>
              {onRetry && (
                <button
                  type="button"
                  onClick={() => {
                    onRetry()
                    onDismiss()
                  }}
                  className="rounded-lg p-1.5 text-mist transition-colors hover:bg-ink-800 hover:text-cyan"
                  aria-label="Tekrar dene"
                  title="Tekrar dene"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-lg p-1.5 text-faint transition-colors hover:bg-ink-800 hover:text-paper"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <motion.div
              className="h-0.5 bg-red/70"
              initial={{ width: '100%' }}
              animate={{ width: '0%' }}
              transition={{ duration: 4.5, ease: 'linear' }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
