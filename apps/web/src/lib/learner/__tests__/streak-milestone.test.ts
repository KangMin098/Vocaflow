// apps/web/src/lib/learner/__tests__/streak-milestone.test.ts
import { describe, expect, it } from 'vitest'

import { streakMilestone, streakMilestoneLabel } from '../streak-milestone'

describe('streakMilestone', () => {
  it('0·음수·NaN 은 없음', () => {
    expect(streakMilestone(0)).toBeNull()
    expect(streakMilestone(-2)).toBeNull()
    expect(streakMilestone(Number.NaN)).toBeNull()
  })
  it('이정표 당일은 reached', () => {
    expect(streakMilestone(7)).toEqual({ kind: 'reached', days: 7 })
    expect(streakMilestoneLabel(30)).toBe('30일 고비를 넘었어요')
  })
  it('사이는 다음 이정표까지 남은 날', () => {
    expect(streakMilestone(1)).toEqual({ kind: 'next', target: 3, left: 2 })
    expect(streakMilestoneLabel(10)).toBe('14일까지 4일')
  })
  it('마지막 이정표 넘으면 없음', () => {
    expect(streakMilestone(400)).toBeNull()
  })
})
