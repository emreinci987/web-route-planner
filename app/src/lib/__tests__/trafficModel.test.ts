import { describe, expect, it } from 'vitest'
import {
  estimateConfidence,
  findBestDeparture,
  forecastDurations,
  isStableForecast,
  trafficProfile,
  trafficTrendAt,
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
