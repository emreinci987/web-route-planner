import { describe, expect, it } from 'vitest'
import { parseLatLng } from '@/lib/parseLatLng'

describe('parseLatLng', () => {
  it('virgüllü koordinatı çözer', () => {
    expect(parseLatLng('41.0369, 28.985')).toEqual({ lat: 41.0369, lng: 28.985 })
  })

  it('boşluk / noktalı virgül ayırıcıyı kabul eder', () => {
    expect(parseLatLng('41.02 29.00')).toEqual({ lat: 41.02, lng: 29 })
    expect(parseLatLng('40.99;29.02')).toEqual({ lat: 40.99, lng: 29.02 })
  })

  it('yer adını ve tek sayıyı reddeder', () => {
    expect(parseLatLng('Kadıköy')).toBeNull()
    expect(parseLatLng('41.0369')).toBeNull()
    expect(parseLatLng('')).toBeNull()
  })

  it('enlem/boylam aralığı dışını reddeder', () => {
    expect(parseLatLng('91, 29')).toBeNull()
    expect(parseLatLng('41, 181')).toBeNull()
  })
})
