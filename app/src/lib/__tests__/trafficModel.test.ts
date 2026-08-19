import { describe, expect, it } from 'vitest'
import {
  GOOGLE_SAMPLE_INTERVAL_MIN,
  calibrateForecastWithAnchors,
  combineDateAndTime,
  dateToDateInput,
  dateToTimeInput,
  formatPlannedDayLabel,
  estimateConfidence,
  findBestDeparture,
  findBestDepartureAround,
  forecastDurations,
  forecastDurationsAround,
  isStableForecast,
  sampleOffsetsMin,
  timeInputToDate,
  trafficProfile,
  trafficTrendAt,
  upcomingDays,
  weekdayShortTr,
} from '@/lib/predict/trafficModel'
import type { DepartureForecast } from '@/lib/types'

const f = (time: string, sec: number): DepartureForecast => ({
  time,
  predictedDurationSec: sec,
  isRecommended: false,
})

// 2025-06-17 Salı (hafta içi), 2025-06-21 Cumartesi
const weekdayAt = (h: number, m = 0) => new Date(2025, 5, 17, h, m)
const saturdayAt = (h: number, m = 0) => new Date(2025, 5, 21, h, m)

describe('trafficProfile', () => {
  it('hafta içi sabah piki (~08:00) gece ve öğle seviyesinden yüksek', () => {
    const morning = trafficProfile(weekdayAt(8, 0))
    expect(morning).toBeGreaterThan(trafficProfile(weekdayAt(3, 0)))
    expect(morning).toBeGreaterThan(trafficProfile(weekdayAt(13, 0)))
  })

  it('hafta içi akşam piki (~18:15) de belirgin (çift pik)', () => {
    const evening = trafficProfile(weekdayAt(18, 15))
    const morning = trafficProfile(weekdayAt(8, 0))
    expect(evening).toBeGreaterThan(trafficProfile(weekdayAt(4, 0)))
    expect(morning).toBeGreaterThan(trafficProfile(weekdayAt(4, 0)))
    // akşam pik katsayısı (0.8) sabahınkinden (0.62) büyük tanımlı
    expect(evening).toBeGreaterThanOrEqual(morning)
  })

  it('gece yarısı dip seviyeye yakın (alt sınır 0.05)', () => {
    const night = trafficProfile(weekdayAt(3, 0))
    expect(night).toBeLessThan(0.2)
    expect(night).toBeGreaterThanOrEqual(0.05)
  })

  it('hafta sonu profili hafta içi piklerden düşük ama gece seviyesinden yüksek', () => {
    expect(trafficProfile(saturdayAt(8, 0))).toBeLessThan(trafficProfile(weekdayAt(8, 0)))
    expect(trafficProfile(saturdayAt(18, 15))).toBeLessThan(trafficProfile(weekdayAt(18, 15)))
    expect(trafficProfile(saturdayAt(18, 15))).toBeGreaterThan(trafficProfile(saturdayAt(3, 0)))
    // hafta sonu öğle vurumu (midday 0.3) da görünür
    expect(trafficProfile(saturdayAt(13, 0))).toBeGreaterThan(trafficProfile(weekdayAt(13, 0)))
  })

  it('tüm gün saatleri için 0..1 aralığında ve deterministik', () => {
    for (let h = 0; h < 24; h++) {
      for (const m of [0, 30]) {
        const d = weekdayAt(h, m)
        const p = trafficProfile(d)
        expect(p).toBeGreaterThanOrEqual(0)
        expect(p).toBeLessThanOrEqual(1)
        expect(trafficProfile(d)).toBe(p) // aynı girdi → aynı çıktı
      }
    }
  })

  it('saniye bileşeni de hesaba katılır', () => {
    const a = new Date(2025, 5, 17, 8, 0, 0)
    const b = new Date(2025, 5, 17, 8, 0, 30)
    expect(trafficProfile(b)).not.toBe(trafficProfile(a))
  })
})

describe('forecastDurations', () => {
  const now = weekdayAt(18, 0)

  it('uzunluk = horizon/step + 1, zamanlar stepMin aralıklı', () => {
    const list = forecastDurations(2100, 600, now, 120, 5)
    expect(list).toHaveLength(25)
    const stepMs = 5 * 60_000
    for (let i = 1; i < list.length; i++) {
      const diff = new Date(list[i]!.time).getTime() - new Date(list[i - 1]!.time).getTime()
      expect(diff).toBe(stepMs)
    }
    expect(list[0]!.time).toBe(now.toISOString())
  })

  it('288 nokta (24 sa × 5 dk) üretir', () => {
    const list = forecastDurations(2100, 600, now, 24 * 60, 5)
    expect(list).toHaveLength(289) // 288 adım + başlangıç
  })

  it('hiçbir tahmin serbest akış süresinin altına düşmez (alt sınır)', () => {
    const base = 2100
    const delay = 600
    const freeFlow = base - delay
    const list = forecastDurations(base, delay, now, 120, 5)
    for (const p of list) {
      expect(p.predictedDurationSec).toBeGreaterThanOrEqual(freeFlow - 2) // yuvarlama payı
    }
  })

  it('EMA etkisi: yumuşatılmış değerler ham bandın üzerine çıkmaz', () => {
    const list = forecastDurations(2100, 600, now, 120, 5)
    const max = Math.max(...list.map((p) => p.predictedDurationSec))
    // ham seri: freeFlow + delay * (profile(t)/profile(now)) — EMA bu bandı aşamaz
    const nowProfile = Math.max(trafficProfile(now), 0.05)
    const rawMax = Math.max(
      ...Array.from({ length: 25 }, (_, k) => {
        const t = new Date(now.getTime() + k * 5 * 60_000)
        return 1500 + 600 * (trafficProfile(t) / nowProfile)
      }),
    )
    expect(max).toBeLessThanOrEqual(Math.round(rawMax) + 1)
    // EMA ilk nokta = ham ilk nokta
    expect(list[0]!.predictedDurationSec).toBe(Math.round(2100))
  })

  it('EMA tek yönlü trendi takip eder ama gecikir (azalan trafikte monotonluk)', () => {
    // sabah piki 08:00'den sonra trafik azalır → süreler kabaca azalır
    const list = forecastDurations(2400, 900, weekdayAt(8, 0), 120, 5)
    const first = list[0]!.predictedDurationSec
    const last = list[list.length - 1]!.predictedDurationSec
    expect(last).toBeLessThan(first)
    // ardışık farklar küçük (EMA yumuşaklığı): ham sıçrama yok
    for (let i = 1; i < list.length; i++) {
      expect(Math.abs(list[i]!.predictedDurationSec - list[i - 1]!.predictedDurationSec)).toBeLessThan(120)
    }
  })

  it('sıfır gecikme → tamamen düz seri', () => {
    const list = forecastDurations(1800, 0, now, 60, 10)
    expect(new Set(list.map((p) => p.predictedDurationSec)).size).toBe(1)
  })

  it('gece yarısı geçişi ISO zamanlarında parse edilebilir', () => {
    const list = forecastDurations(1800, 300, weekdayAt(23, 50), 30, 5)
    expect(list).toHaveLength(7)
    for (const p of list) {
      expect(Number.isNaN(new Date(p.time).getTime())).toBe(false)
    }
  })

  it('isRecommended varsayılan olarak false üretilir', () => {
    const list = forecastDurations(2100, 600, now, 30, 5)
    expect(list.every((p) => p.isRecommended === false)).toBe(true)
  })

  it('saçma adım/ufuk değerlerinde bile en az 2 nokta üretir', () => {
    const list = forecastDurations(1800, 300, now, 0, 0)
    expect(list.length).toBeGreaterThanOrEqual(2)
  })
})

describe('findBestDeparture', () => {
  it('en kısa süreli kalkışı seçer ve kazancı hesaplar (şimdi 35dk, 30dk sonra 28dk → 7dk)', () => {
    const rec = findBestDeparture([
      f('2025-06-17T18:00:00', 35 * 60),
      f('2025-06-17T18:30:00', 28 * 60),
      f('2025-06-17T19:00:00', 31 * 60),
    ])
    expect(rec.best.time).toBe('2025-06-17T18:30:00')
    expect(rec.best.predictedDurationSec).toBe(28 * 60)
    expect(rec.best.isRecommended).toBe(true)
    expect(rec.savingSec).toBe(7 * 60)
    expect(rec.now.time).toBe('2025-06-17T18:00:00')
  })

  it('eşit sürelerde en erken kalkış kazanır', () => {
    const rec = findBestDeparture([f('t0', 600), f('t1', 600), f('t2', 600)])
    expect(rec.best.time).toBe('t0')
    expect(rec.savingSec).toBe(0)
  })

  it('ilk eleman en iyiyse kazanç 0 ve best.isRecommended true döner', () => {
    const rec = findBestDeparture([f('t0', 500), f('t1', 800), f('t2', 900)])
    expect(rec.best.time).toBe('t0')
    expect(rec.savingSec).toBe(0)
    expect(rec.best.isRecommended).toBe(true)
  })

  it('orijinal seri elemanını mutasyona uğratmaz (kopya döner)', () => {
    const list = [f('t0', 900), f('t1', 500)]
    const rec = findBestDeparture(list)
    expect(list[1]!.isRecommended).toBe(false)
    expect(rec.best).not.toBe(list[1])
  })

  it('boş seri hata fırlatır', () => {
    expect(() => findBestDeparture([])).toThrow(/boş/)
  })

  it('tek elemanlı seri: best = now, kazanç 0', () => {
    const rec = findBestDeparture([f('t0', 700)])
    expect(rec.best.time).toBe('t0')
    expect(rec.now.time).toBe('t0')
    expect(rec.savingSec).toBe(0)
  })
})

describe('isStableForecast', () => {
  it('fark eşiğin altındaysa stabil', () => {
    expect(isStableForecast([f('t0', 600), f('t1', 700)], 120)).toBe(true)
  })
  it('fark eşiğin üstündeyse stabil değil', () => {
    expect(isStableForecast([f('t0', 600), f('t1', 900)], 120)).toBe(false)
  })
  it('eşiğe eşit fark stabil sayılır (<=)', () => {
    expect(isStableForecast([f('t0', 600), f('t1', 720)], 120)).toBe(true)
  })
  it('2 elemandan kısa seri her zaman stabil', () => {
    expect(isStableForecast([])).toBe(true)
    expect(isStableForecast([f('t0', 600)])).toBe(true)
  })
  it('sıralama önemsiz — min/max üzerinden karar verir', () => {
    const list = [f('t0', 900), f('t1', 600), f('t2', 800)]
    expect(isStableForecast(list, 400)).toBe(true)
    expect(isStableForecast(list, 200)).toBe(false)
  })
})

describe('estimateConfidence', () => {
  it('2 elemandan kısa seride varsayılan 80', () => {
    expect(estimateConfidence([])).toBe(80)
    expect(estimateConfidence([f('t0', 600)])).toBe(80)
  })
  it('düz seri (spread yok) 80 döner', () => {
    const flat = Array.from({ length: 10 }, (_, i) => f(`t${i}`, 600))
    expect(estimateConfidence(flat)).toBe(80)
  })
  it('yüksek spread güven skorunu artırır, 72..97 bandında kalır', () => {
    const spiky = [f('t0', 600), f('t1', 1800), f('t2', 600), f('t3', 1500)]
    const c = estimateConfidence(spiky)
    expect(c).toBeGreaterThan(80)
    expect(c).toBeLessThanOrEqual(97)
    expect(c).toBeGreaterThanOrEqual(72)
  })
  it('sonuç her zaman tamsayı ve %72-97 aralığında', () => {
    const list = forecastDurations(2100, 900, weekdayAt(17, 30), 120, 5)
    const c = estimateConfidence(list)
    expect(Number.isInteger(c)).toBe(true)
    expect(c).toBeGreaterThanOrEqual(72)
    expect(c).toBeLessThanOrEqual(97)
  })
})

describe('trafficTrendAt', () => {
  it('pike giderken "trafik yoğunlaşıyor"', () => {
    expect(trafficTrendAt(weekdayAt(7, 30))).toBe('trafik yoğunlaşıyor')
  })
  it('pikten çıkarken "trafik hafifliyor"', () => {
    expect(trafficTrendAt(weekdayAt(18, 30))).toBe('trafik hafifliyor')
  })
  it('gece düz bölgede "trafik stabil"', () => {
    expect(trafficTrendAt(weekdayAt(3, 0))).toBe('trafik stabil')
  })
  it('gece yarısı geçişinde hata fırlatmaz', () => {
    expect(typeof trafficTrendAt(weekdayAt(23, 55))).toBe('string')
  })
})

describe('findBestDepartureAround', () => {
  // ±90 dk pencere, 15 dk adım — 13 nokta (17:00–20:00)
  const windowSeries = (): DepartureForecast[] => {
    const durations = [50, 48, 46, 45, 44, 43, 40, 38, 39, 41, 37, 36, 35]
    return durations.map((sec, k) => f(new Date(2025, 5, 17, 17, k * 15).toISOString(), sec * 60))
  }
  const anchor = weekdayAt(18, 30)

  it('pencerenin minimumunu (en hızlı) bulur ve isRecommended işaretler', () => {
    const rec = findBestDepartureAround(windowSeries(), anchor)
    expect(rec.best.predictedDurationSec).toBe(35 * 60)
    expect(rec.best.isRecommended).toBe(true)
  })

  it('anchor noktası planlanan saate en yakın tahmindir', () => {
    const rec = findBestDepartureAround(windowSeries(), anchor)
    expect(new Date(rec.anchorPoint.time).getHours()).toBe(18)
    expect(new Date(rec.anchorPoint.time).getMinutes()).toBe(30)
  })

  it('kazanç planlanan andaki süreye göre hesaplanır', () => {
    const rec = findBestDepartureAround(windowSeries(), anchor)
    // anchor (18:30) = 40 dk, best = 35 dk → 5 dk kazanç
    expect(rec.savingSec).toBe((40 - 35) * 60)
  })

  it('notBefore geçmişteki daha ucuz noktaları adaylıktan çıkarır', () => {
    // 20:00 anchor; geçmişte 35 dk var ama notBefore sonrası en iyi 35'ten büyükse…
    // seriyi ters çevirip geçmişe ucuz nokta koyalım
    const series = windowSeries()
    const rec = findBestDepartureAround(series, weekdayAt(20, 0), weekdayAt(19, 45))
    // aday havuzu 19:45 sonrası: 41, 37, 36, 35 → best yine 35 (20:00)
    expect(rec.best.predictedDurationSec).toBe(35 * 60)
    const rec2 = findBestDepartureAround(series, weekdayAt(17, 0), weekdayAt(19, 0))
    // 19:00 öncesi tüm ucuz noktalar elenir → adaylar 19:00+: 39,41,37,36,35
    expect(rec2.best.predictedDurationSec).toBe(35 * 60)
  })

  it('anchor minimumun kendisiyse kazanç 0 olur (negatif üretmez)', () => {
    const rec = findBestDepartureAround(windowSeries(), weekdayAt(20, 0))
    expect(rec.savingSec).toBe(0)
  })

  it('boş seri hata fırlatır', () => {
    expect(() => findBestDepartureAround([], anchor)).toThrow()
  })
})

describe('forecastDurationsAround', () => {
  const night = weekdayAt(22, 0) // gece ölçümü — gecikme ≈ 0

  it('gece ölçümüyle bile ertesi sabah piki eğri olarak görünür', () => {
    // freeFlow ≈ 20 dk, gece ölçümünde gecikme yok
    const series = forecastDurationsAround(20 * 60, 0, night, new Date(2025, 5, 18, 6, 30), 180, 15)
    const at = (h: number, m: number) =>
      series.find((f) => {
        const d = new Date(f.time)
        return d.getHours() === h && d.getMinutes() === m
      })!
    const edge = at(6, 30).predictedDurationSec
    const peak = at(8, 0).predictedDurationSec
    expect(peak).toBeGreaterThan(edge + 60) // pik, pencere kenarından belirgin yüksek
    expect(edge).toBeGreaterThan(19 * 60) // freeFlow'un altına düşmez
  })

  it('13 nokta üretir (±90 dk, 15 dk adım)', () => {
    const series = forecastDurationsAround(20 * 60, 0, night, new Date(2025, 5, 18, 6, 30), 180, 15)
    expect(series).toHaveLength(13)
    expect(new Date(series[0]!.time).getHours()).toBe(6)
    expect(new Date(series[12]!.time).getHours()).toBe(9)
  })

  it('25 nokta üretir (±3 sa, 15 dk adım)', () => {
    const series = forecastDurationsAround(20 * 60, 0, night, new Date(2025, 5, 18, 5, 30), 360, 15)
    expect(series).toHaveLength(25)
    expect(new Date(series[0]!.time).getHours()).toBe(5)
    expect(new Date(series[24]!.time).getHours()).toBe(11)
  })

  it('pikte ölçülen rotada ölçülen duyarlılık baskın gelir', () => {
    // sabah pikte ölçüm: base 40 dk, gecikme 20 dk → K ölçülen yüksek
    const rushHour = weekdayAt(8, 0)
    const series = forecastDurationsAround(40 * 60, 20 * 60, rushHour, weekdayAt(6, 30), 180, 15)
    const peakSec = Math.max(...series.map((f) => f.predictedDurationSec))
    expect(peakSec).toBeGreaterThan(34 * 60)
  })

  it('ölçüm anındaki tahmin base süreyle çelişmez (uzun rota regresyonu)', () => {
    // 478 km otoyol: base 4sa51dk, gecikme 20 dk — K tabanı eğriyi şişirmesin
    const base = 4 * 3600 + 51 * 60
    const series = forecastDurationsAround(base, 20 * 60, night, new Date(2025, 5, 17, 20, 30), 180, 15)
    const atMeasurement = series.find((f) => {
      const d = new Date(f.time)
      return d.getHours() === 22 && d.getMinutes() === 0
    })!
    // normalize edilmemiş olsaydı ~7 saat çıkardı; şimdi base'in ±%3'ü içinde
    expect(Math.abs(atMeasurement.predictedDurationSec - base)).toBeLessThan(base * 0.03)
  })
})

describe('timeInputToDate / dateToTimeInput', () => {
  it('gelecekteki saat bugüne verilir', () => {
    const now = weekdayAt(10, 0)
    const d = timeInputToDate('18:30', now)!
    expect(d.getDate()).toBe(17)
    expect(d.getHours()).toBe(18)
    expect(d.getMinutes()).toBe(30)
  })

  it('geçmişte kalan saat yarına kaydırılır', () => {
    const now = weekdayAt(18, 45)
    const d = timeInputToDate('18:30', now)!
    expect(d.getDate()).toBe(18)
  })

  it('şu anın kendisi de yarına kaydırılır (≤ now)', () => {
    const now = weekdayAt(18, 30)
    expect(timeInputToDate('18:30', now)!.getDate()).toBe(18)
  })

  it('geçersiz girdi null döner', () => {
    expect(timeInputToDate('25:00')).toBeNull()
    expect(timeInputToDate('ab:cd')).toBeNull()
    expect(timeInputToDate('')).toBeNull()
  })

  it('dateToTimeInput sıfır dolgulu HH:mm üretir', () => {
    expect(dateToTimeInput(weekdayAt(8, 5))).toBe('08:05')
  })
})

describe('combineDateAndTime / dateToDateInput', () => {
  it('seçilen takvim günü ve saati birleştirir (hafta sonuna kaymaz)', () => {
    const d = combineDateAndTime('2025-06-21', '10:00')! // Cumartesi
    expect(d.getDay()).toBe(6)
    expect(d.getHours()).toBe(10)
    expect(dateToDateInput(d)).toBe('2025-06-21')
  })

  it('geçersiz tarih veya saat null döner', () => {
    expect(combineDateAndTime('2025-13-01', '10:00')).toBeNull()
    expect(combineDateAndTime('2025-06-21', '25:00')).toBeNull()
    expect(combineDateAndTime('', '10:00')).toBeNull()
  })
})

describe('formatPlannedDayLabel / upcomingDays', () => {
  const wednesday = new Date(2025, 5, 18, 7, 45)

  it('bugün ve yarın etiketlerini haftanın günüyle verir', () => {
    expect(formatPlannedDayLabel(wednesday, wednesday)).toBe('bugün · Çarşamba')
    expect(formatPlannedDayLabel(new Date(2025, 5, 19, 8, 0), wednesday)).toBe('yarın · Perşembe')
    expect(formatPlannedDayLabel(wednesday, new Date(2025, 7, 19))).toBe('Çarşamba')
  })

  it('önümüzdeki 7 günü bugünden başlatır', () => {
    const days = upcomingDays(wednesday, 7)
    expect(days).toHaveLength(7)
    expect(dateToDateInput(days[0]!)).toBe('2025-06-18')
    expect(dateToDateInput(days[6]!)).toBe('2025-06-24')
    expect(weekdayShortTr(days[0]!)).toBe('Çar')
  })
})

describe('sampleOffsetsMin', () => {
  it('2 saatlik ufukta 30 dk aralıkla 5 örnek üretir', () => {
    expect(GOOGLE_SAMPLE_INTERVAL_MIN).toBe(30)
    expect(sampleOffsetsMin(120)).toEqual([0, 30, 60, 90, 120])
  })

  it('ufuk 30 dk katı değilse yalnızca ızgara noktalarını tutar', () => {
    expect(sampleOffsetsMin(125, 30)).toEqual([0, 30, 60, 90, 120])
  })
})

describe('calibrateForecastWithAnchors', () => {
  const t0 = Date.parse('2025-06-17T18:00:00.000Z')

  it('çapa noktalarında Google süresini kullanır, yerel tümseği korur', () => {
    const local: DepartureForecast[] = [
      f('2025-06-17T18:00:00.000Z', 100),
      f('2025-06-17T18:15:00.000Z', 200),
      f('2025-06-17T18:30:00.000Z', 100),
    ]
    const out = calibrateForecastWithAnchors(local, [
      { timeMs: t0, durationSec: 1000 },
      { timeMs: t0 + 30 * 60_000, durationSec: 1000 },
    ])
    expect(out).toHaveLength(3)
    expect(out[0]!.predictedDurationSec).toBe(1000)
    expect(out[2]!.predictedDurationSec).toBe(1000)
    // yerel 200 tümseği 10× ölçeklenir; düz Google interpolasyonu 1000 olurdu
    expect(out[1]!.predictedDurationSec).toBe(2000)
    expect(out[0]!.time).toBe(local[0]!.time)
  })

  it('çapa yoksa yerel seriyi değiştirmez', () => {
    const local = [f('2025-06-17T18:00:00.000Z', 1800)]
    expect(calibrateForecastWithAnchors(local, [])).toEqual(local)
  })
})
