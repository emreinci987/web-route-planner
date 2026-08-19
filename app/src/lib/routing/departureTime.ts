/** Routes API geçmiş zamanı reddeder — istek gecikmesine karşı en az 1 dk pay. */
const MIN_FUTURE_MS = 60_000

/**
 * computeRoutes'a verilecek kalkış anı.
 * Planlanan saat gelecekteyse onu kullan; yoksa (şimdi / geçmiş) now+1dk.
 */
export function effectiveDepartureTime(planned: Date | null | undefined, now = new Date()): Date {
  const min = new Date(now.getTime() + MIN_FUTURE_MS)
  if (planned && planned.getTime() > min.getTime()) return planned
  return min
}
