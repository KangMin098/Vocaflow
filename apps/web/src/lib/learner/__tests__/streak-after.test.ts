// apps/web/src/lib/learner/__tests__/streak-after.test.ts
import { describe, expect, it } from 'vitest'

import { streakAfterFrom } from '@/lib/learner/streak-after'

const day = (n: number) => ({ minutes: n, words: 0, reviews: 0 })

describe('streakAfterFrom', () => {
  it('keeps the streak when today already counts', () => {
    expect(streakAfterFrom({ streak: 3, activityUnavailable: false, days28: [day(0), day(5)] })).toBe(3)
  })
  it('adds today when this session is the first activity', () => {
    expect(streakAfterFrom({ streak: 2, activityUnavailable: false, days28: [day(5), day(0)] })).toBe(3)
  })
  it('is unknown without reliable activity', () => {
    expect(streakAfterFrom(null)).toBeNull()
    expect(streakAfterFrom({ streak: 2, activityUnavailable: true, days28: [day(1)] })).toBeNull()
    expect(streakAfterFrom({ streak: 2, activityUnavailable: false, days28: [] })).toBeNull()
  })
})
