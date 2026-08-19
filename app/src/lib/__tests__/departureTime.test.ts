import { describe, expect, it } from 'vitest'
import { effectiveDepartureTime } from '@/lib/routing/departureTime'

describe('effectiveDepartureTime', () => {
  const now = new Date(2025, 5, 17, 22, 30)

  it('plan yoksa now+1dk döner (Routes API geçmişi reddeder)', () => {
    const at = effectiveDepartureTime(undefined, now)
    expect(at.getTime()).toBe(now.getTime() + 60_000)
  })

  it('gelecekteki planlanan saati olduğu gibi kullanır', () => {
    const planned = new Date(2025, 5, 18, 8, 0)
    expect(effectiveDepartureTime(planned, now)).toBe(planned)
  })

  it('geçmiş planı now+1dk\'ya yükseltir', () => {
    const past = new Date(2025, 5, 17, 8, 0)
    expect(effectiveDepartureTime(past, now).getTime()).toBe(now.getTime() + 60_000)
  })
})
