import type { DepartureForecast } from '../types'

/**
 * Zaman serisi trafik tahmin modeli — saf fonksiyonlar, IO yok.
 *
 * Model: günün saati + haftanın günü bazlı deterministik yoğunluk profili
 * (çift pik: sabah ~08:00, akşam ~18:15). Kalkış zamanı tahminleri bu profile
 * göre ölçeklenir ve EMA ile yumuşatılır. Tüm fonksiyonlar aynı girdi için
 * aynı çıktıyı üretir (unit test hedefi).
 */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const gauss = (x: number, mu: number, sigma: number): number => {
  const d = (x - mu) / sigma
  return Math.exp(-0.5 * d * d)
}

/**
 * Verilen an için 0..1 arası trafik yoğunluk katsayısı.
 * Hafta içi çift pik (sabah 07:30-09:30, akşam 17:00-19:30),
 * hafta sonu daha düşük ve yayvan profil, gece dip seviye.
 */
export function trafficProfile(date: Date): number {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  const day = date.getDay() // 0 Pazar, 6 Cumartesi
  const weekend = day === 0 || day === 6

  const base = 0.1
  const morning = (weekend ? 0.22 : 0.62) * gauss(hour, 8.0, 1.3)
  const evening = (weekend ? 0.38 : 0.8) * gauss(hour, 18.25, 1.8)
  const midday = (weekend ? 0.3 : 0.14) * gauss(hour, 13.0, 2.4)

  return clamp(base + morning + evening + midday, 0.05, 1)
}

/** EMA yumuşatma katsayısı — hafif, son gözlemlere ağırlık verir */
const EMA_ALPHA = 0.4

/**
 * Her kalkış zamanı için tahmini süre serisi üretir.
 *
 * @param baseDurationSec  Seçili rotanın "şimdi" ölçülen toplam süresi (trafik dahil)
 * @param baseDelaySec     "Şimdi" ölçülen trafik gecikmesi (duration - freeFlow)
 * @param now              Referans an (ilk tahmin noktası = şimdi)
 * @param horizonMin       Ufuk (varsayılan 120 dk)
 * @param stepMin          Adım (varsayılan 5 dk)
 *
 * Edge-case'ler: gece yarısı geçişi (Date aritmetiği ile doğal), hafta sonu
 * (profilde gömülü), eşit süreler (en erken kalkış önerilir), sıfır gecikme
 * (düz seri üretilir).
 */
export function forecastDurations(
  baseDurationSec: number,
  baseDelaySec: number,
  now: Date,
  horizonMin = 120,
  stepMin = 5,
): DepartureForecast[] {
  const steps = Math.max(1, Math.floor(horizonMin / Math.max(1, stepMin)))
  const freeFlowSec = Math.max(0, baseDurationSec - Math.max(0, baseDelaySec))
  const nowProfile = Math.max(trafficProfile(now), 0.05)

  const raw: number[] = []
  for (let k = 0; k <= steps; k++) {
    const t = new Date(now.getTime() + k * stepMin * 60_000)
    const scale = trafficProfile(t) / nowProfile
    raw.push(freeFlowSec + Math.max(0, baseDelaySec) * scale)
  }

  // EMA yumuşatma: s[0] = raw[0]; s[k] = α·raw[k] + (1-α)·s[k-1]
  const smoothed: number[] = []
  for (let k = 0; k < raw.length; k++) {
    const prev = k === 0 ? raw[k]! : smoothed[k - 1]!
    smoothed.push(EMA_ALPHA * raw[k]! + (1 - EMA_ALPHA) * prev)
  }

  return smoothed.map((durationSec, k) => ({
    time: new Date(now.getTime() + k * stepMin * 60_000).toISOString(),
    predictedDurationSec: Math.round(durationSec),
    isRecommended: false,
  }))
}

export interface BestDeparture {
  /** En kısa tahmini süreli kalkış (isRecommended: true kopyası) */
  best: DepartureForecast
  /** "Şimdi" çıkmaya göre kazanç (sn) — negatif olmaz */
  savingSec: number
  /** Şimdi çıkış tahmini (serinin ilk elemanı) */
  now: DepartureForecast
}

/**
 * En iyi kalkış zamanını bulur. Eşit sürelerde en erken kalkış kazanır
 * (kullanıcıyı gereksiz bekletmemek için). Boş seri hata fırlatır.
 */
export function findBestDeparture(forecasts: DepartureForecast[]): BestDeparture {
  if (forecasts.length === 0) {
    throw new Error('findBestDeparture: boş tahmin serisi')
  }
  let bestIdx = 0
  for (let i = 1; i < forecasts.length; i++) {
    if (forecasts[i]!.predictedDurationSec < forecasts[bestIdx]!.predictedDurationSec) {
      bestIdx = i
    }
  }
  const now = forecasts[0]!
  const bestRaw = forecasts[bestIdx]!
  const best: DepartureForecast = { ...bestRaw, isRecommended: true }
  return {
    best,
    savingSec: Math.max(0, now.predictedDurationSec - best.predictedDurationSec),
    now,
  }
}

/**
 * Seri "stabil" mi? (maks - min farkı eşiğin altında → tahmine gerek yok)
 * Gece düz trafiği gibi durumlar için.
 */
export function isStableForecast(forecasts: DepartureForecast[], thresholdSec = 120): boolean {
  if (forecasts.length < 2) return true
  let min = Infinity
  let max = -Infinity
  for (const f of forecasts) {
    if (f.predictedDurationSec < min) min = f.predictedDurationSec
    if (f.predictedDurationSec > max) max = f.predictedDurationSec
  }
  return max - min <= thresholdSec
}

/**
 * Model güven skoru (yüzde) — deterministik sözde-skor:
 * yoğunluk değişimi ne kadar belirginse model o kadar "güvenli" ayrışır.
 */
export function estimateConfidence(forecasts: DepartureForecast[]): number {
  if (forecasts.length < 2) return 80
  let min = Infinity
  let max = -Infinity
  for (const f of forecasts) {
    if (f.predictedDurationSec < min) min = f.predictedDurationSec
    if (f.predictedDurationSec > max) max = f.predictedDurationSec
  }
  const mean = forecasts.reduce((s, f) => s + f.predictedDurationSec, 0) / forecasts.length
  const spreadRatio = mean > 0 ? (max - min) / mean : 0
  return Math.round(clamp(80 + spreadRatio * 120, 72, 97))
}

/**
 * Bir kalkış anından 15 dk sonrasına göre trafik trendi metni.
 * Chart tooltip'i için: "trafik hafifliyor" / "trafik yoğunlaşıyor" / "trafik stabil".
 */
export function trafficTrendAt(time: Date): string {
  const now = trafficProfile(time)
  const later = trafficProfile(new Date(time.getTime() + 15 * 60_000))
  const diff = later - now
  if (diff < -0.02) return 'trafik hafifliyor'
  if (diff > 0.02) return 'trafik yoğunlaşıyor'
  return 'trafik stabil'
}
