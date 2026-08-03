/** Süre / mesafe / saat formatlama — saf fonksiyonlar, Türkçe çıktı */

const pad2 = (n: number) => String(n).padStart(2, '0')

/** 2100 sn → "35 dk" · 3900 sn → "1 sa 5 dk" · 7200 sn → "2 sa" */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec))
  const totalMin = Math.round(sec / 60)
  if (totalMin < 60) return `${totalMin} dk`
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return m === 0 ? `${h} sa` : `${h} sa ${m} dk`
}

/** 14200 → "14,2 km" · 850 → "850 m" (Türkçe ondalık virgül) */
export function formatDistance(meters: number): string {
  const m = Math.max(0, meters)
  if (m < 1000) return `${Math.round(m)} m`
  const km = m / 1000
  const text = km >= 100 ? String(Math.round(km)) : km.toFixed(1).replace('.', ',')
  return `${text} km`
}

/** Date veya ISO string → "18:30" (yerel saat) */
export function formatClock(time: Date | string): string {
  const d = typeof time === 'string' ? new Date(time) : time
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** Trafik gecikmesi rozeti: 540 sn → "+9 dk" · 0 → "akıcı" */
export function formatDelay(delaySec: number): string {
  const min = Math.round(delaySec / 60)
  return min <= 0 ? 'akıcı' : `+${min} dk`
}

/** "şimdi"den itibaren dakika farkı → "Şimdi" / "+30 dk" / "+1 sa" / "+1,5 sa" */
export function formatOffset(minutes: number): string {
  if (minutes <= 0) return 'Şimdi'
  if (minutes < 60) return `+${minutes} dk`
  const h = minutes / 60
  return `+${String(Number(h.toFixed(2))).replace('.', ',')} sa`
}

/** Kalkış cümlesi: "18:30'da çıkarsan" */
export function departureSentence(time: string): string {
  return `${formatClock(time)} çıkış`
}
