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

/**
 * Rotanın ölçülen trafik duyarlılığı şehir ortalamasının altındaysa kullanılan
 * taban katsayı — gece ölçümü (gecikme≈0) gelecek pikleri görünür kılsın diye.
 * Profil=1.0'da süre freeFlow'un ~(1+K) katı olur.
 */
const CONGESTION_SENSITIVITY_DEFAULT = 0.8

/**
 * Planlanan bir an etrafındaki pencere (örn. ±90 dk) için süre serisi.
 *
 * forecastDurations'dan farkı: ölçüm anındaki gecikmeyi ölçeklemek yerine
 * rotanın trafik duyarlılığını (K) kalibre edip her noktada profile uygular:
 *   K = max(ölçülen duyarlılık, şehir ortalaması)
 *   süre(t) = freeFlow × (1 + K × profil(t))
 * Böylece gece alınan "sakin" ölçümle bile ertesi sabahın piki eğri olarak
 * çıkar. Ölçüm pikte alındıysa rota-özel değer baskın gelir (K ölçülür).
 *
 * @param measuredAt  baseDurationSec'in ölçüldüğü an (canlı Routes çağrısı zamanı)
 * @param start       Pencerenin ilk noktası (anchor − beforeMin)
 */
export function forecastDurationsAround(
  baseDurationSec: number,
  baseDelaySec: number,
  measuredAt: Date,
  start: Date,
  horizonMin: number,
  stepMin: number,
): DepartureForecast[] {
  const steps = Math.max(1, Math.floor(horizonMin / Math.max(1, stepMin)))
  const freeFlowSec = Math.max(60, baseDurationSec - Math.max(0, baseDelaySec))
  const profileRef = Math.max(trafficProfile(measuredAt), 0.05)
  const kMeasured = Math.max(0, baseDelaySec) / (freeFlowSec * profileRef)
  const k = Math.max(kMeasured, CONGESTION_SENSITIVITY_DEFAULT)

  const raw: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = new Date(start.getTime() + i * stepMin * 60_000)
    raw.push(freeFlowSec * (1 + k * trafficProfile(t)))
  }

  const smoothed: number[] = []
  for (let i = 0; i < raw.length; i++) {
    const prev = i === 0 ? raw[i]! : smoothed[i - 1]!
    smoothed.push(EMA_ALPHA * raw[i]! + (1 - EMA_ALPHA) * prev)
  }

  // Eğriyi canlı ölçüme sabitle: K tabanı (K_DEFAULT) gece/otoyol ölçümlerinde
  // eğriyi şişirebilir — ölçüm anına en yakın nokta baseDurationSec'e eşitlenecek
  // şekilde tüm seriyi oransal ölçekle (EMA sonrası yapılır ki yumuşatma kayması
  // da telafi edilsin). Böylece rota kartındaki süre ile grafik asla çelişmez
  // (ölçülen K baskınsa normFactor ≈ 1).
  let refIdx = 0
  let refDist = Infinity
  for (let i = 0; i <= steps; i++) {
    const d = Math.abs(start.getTime() + i * stepMin * 60_000 - measuredAt.getTime())
    if (d < refDist) {
      refDist = d
      refIdx = i
    }
  }
  const normFactor = baseDurationSec / Math.max(60, smoothed[refIdx]!)

  return smoothed.map((durationSec, i) => ({
    time: new Date(start.getTime() + i * stepMin * 60_000).toISOString(),
    predictedDurationSec: Math.round(durationSec * normFactor),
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

export interface BestDepartureAround {
  /** Pencerenin en kısa süreli kalkışı (isRecommended: true kopyası) */
  best: DepartureForecast
  /** Planlanan ana en yakın tahmin noktası */
  anchorPoint: DepartureForecast
  /** Planlanan anda çıkmaya göre kazanç (sn) — negatif olmaz */
  savingSec: number
}

/**
 * Kullanıcının planladığı saat etrafındaki pencerede (örn. ±90 dk) en iyi
 * kalkışı bulur. Kazanç, serinin ilk elemanına değil planlanan andaki süreye
 * göre hesaplanır. notBefore verilirse (genelde şimdi) geçmişte kalan noktalar
 * aday olamaz — kullanıcıya geçmişe çıkış önerilmez.
 */
export function findBestDepartureAround(
  forecasts: DepartureForecast[],
  anchor: Date,
  notBefore?: Date,
): BestDepartureAround {
  if (forecasts.length === 0) {
    throw new Error('findBestDepartureAround: boş tahmin serisi')
  }
  const anchorMs = anchor.getTime()
  const cutoffMs = notBefore ? notBefore.getTime() - 60_000 : -Infinity

  let anchorPoint = forecasts[0]!
  let anchorDist = Infinity
  for (const f of forecasts) {
    const d = Math.abs(new Date(f.time).getTime() - anchorMs)
    if (d < anchorDist) {
      anchorDist = d
      anchorPoint = f
    }
  }

  let best: DepartureForecast | null = null
  for (const f of forecasts) {
    if (new Date(f.time).getTime() < cutoffMs) continue
    if (!best || f.predictedDurationSec < best.predictedDurationSec) best = f
  }
  // tüm adaylar geçmişte kaldıysa (anchor çok geride) serinin minimumuna düş
  if (!best) {
    best = forecasts[0]!
    for (const f of forecasts) {
      if (f.predictedDurationSec < best.predictedDurationSec) best = f
    }
  }

  return {
    best: { ...best, isRecommended: true },
    anchorPoint,
    savingSec: Math.max(0, anchorPoint.predictedDurationSec - best.predictedDurationSec),
  }
}

/** "18:30" inputunu Date'e çevirir — bugün geçmişte kaldıysa yarın */
export function timeInputToDate(hhmm: string, now = new Date()): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  const candidate = new Date(now)
  candidate.setHours(h, min, 0, 0)
  if (candidate.getTime() <= now.getTime()) {
    candidate.setDate(candidate.getDate() + 1)
  }
  return candidate
}

/** Date'i time input değerine ("18:30") çevirir */
export function dateToTimeInput(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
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
