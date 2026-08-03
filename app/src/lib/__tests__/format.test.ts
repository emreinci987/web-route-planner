import { describe, expect, it } from 'vitest'
import {
  departureSentence,
  formatClock,
  formatDelay,
  formatDistance,
  formatDuration,
  formatOffset,
} from '@/lib/format'

describe('formatDuration', () => {
  it('dakika altı ve dakika değerleri', () => {
    expect(formatDuration(0)).toBe('0 dk')
    expect(formatDuration(59)).toBe('1 dk') // yuvarlama
    expect(formatDuration(2100)).toBe('35 dk')
  })
  it('saat + dakika kombinasyonları', () => {
    expect(formatDuration(3900)).toBe('1 sa 5 dk')
    expect(formatDuration(7200)).toBe('2 sa')
    expect(formatDuration(3600)).toBe('1 sa')
  })
  it('negatif değer 0\'a kenetlenir', () => {
    expect(formatDuration(-500)).toBe('0 dk')
  })
  it('kesirli saniyeler yuvarlanır', () => {
    expect(formatDuration(90.4)).toBe('2 dk')
    expect(formatDuration(89.4)).toBe('1 dk')
  })
})

describe('formatDistance', () => {
  it('1000 m altı metre olarak', () => {
    expect(formatDistance(0)).toBe('0 m')
    expect(formatDistance(850)).toBe('850 m')
    expect(formatDistance(999)).toBe('999 m')
  })
  it('km üstü Türkçe virgüllü ondalık', () => {
    expect(formatDistance(1000)).toBe('1,0 km')
    expect(formatDistance(14200)).toBe('14,2 km')
    expect(formatDistance(99_950)).toBe('100,0 km')
  })
  it('100 km ve üstü yuvarlak tam sayı', () => {
    expect(formatDistance(350_400)).toBe('350 km')
  })
  it('negatif değer 0\'a kenetlenir', () => {
    expect(formatDistance(-100)).toBe('0 m')
  })
})

describe('formatClock', () => {
  it('Date ve ISO string eşdeğer çıktı üretir', () => {
    const d = new Date(2025, 5, 17, 18, 30)
    expect(formatClock(d)).toBe('18:30')
    expect(formatClock(d.toISOString())).toBe('18:30')
  })
  it('tek haneli saat/dakika sıfır dolgulu', () => {
    expect(formatClock(new Date(2025, 0, 1, 7, 5))).toBe('07:05')
    expect(formatClock(new Date(2025, 0, 1, 0, 0))).toBe('00:00')
  })
})

describe('formatDelay', () => {
  it('pozitif gecikme "+N dk"', () => {
    expect(formatDelay(540)).toBe('+9 dk')
    expect(formatDelay(60)).toBe('+1 dk')
  })
  it('sıfır/negatif gecikme "akıcı"', () => {
    expect(formatDelay(0)).toBe('akıcı')
    expect(formatDelay(-120)).toBe('akıcı')
    expect(formatDelay(20)).toBe('akıcı') // 20 sn → 0 dk
    expect(formatDelay(30)).toBe('+1 dk') // Math.round(0.5) = 1 dk
  })
})

describe('formatOffset', () => {
  it('0 ve negatif → "Şimdi"', () => {
    expect(formatOffset(0)).toBe('Şimdi')
    expect(formatOffset(-10)).toBe('Şimdi')
  })
  it('60 dk altı "+N dk"', () => {
    expect(formatOffset(30)).toBe('+30 dk')
    expect(formatOffset(59)).toBe('+59 dk')
  })
  it('saat üstü ondalıklı saat (virgüllü)', () => {
    expect(formatOffset(60)).toBe('+1 sa')
    expect(formatOffset(90)).toBe('+1,5 sa')
    expect(formatOffset(120)).toBe('+2 sa')
    expect(formatOffset(135)).toBe('+2,25 sa')
  })
})

describe('departureSentence', () => {
  it('saat etiketi üretir', () => {
    const iso = new Date(2025, 5, 17, 18, 30).toISOString()
    expect(departureSentence(iso)).toBe("18:30 çıkış")
  })
})
