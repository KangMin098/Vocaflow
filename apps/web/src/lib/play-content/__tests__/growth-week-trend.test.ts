// apps/web/src/lib/play-content/__tests__/growth-week-trend.test.ts
import { describe, expect, it } from 'vitest'
import { computeGrowth, weekTrend, type GrowthWeek, type PlayGrowth } from '../growth'

const base: PlayGrowth = {
  skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0,
}
const week = (start: number, listen: number, speak = 0, read = 0, write = 0): GrowthWeek => ({ start, skills: { listen, speak, read, write }, listening: null })

describe('weekTrend (4주 동안 놀이)', () => {
  it('sums the four skills per week, oldest to newest, with the biggest week', () => {
    const trend = weekTrend({ ...base, weeks: [week(79, 1), week(86, 0), week(93, 2, 1, 1), week(100, 4, 2, 2, 1)] })
    expect(trend).toEqual({ weeks: [{ start: 79, total: 1 }, { start: 86, total: 0 }, { start: 93, total: 4 }, { start: 100, total: 9 }], max: 9 })
  })
  it('hides when there are no weekly records or every week is empty', () => {
    expect(weekTrend(base)).toBeNull()
    expect(weekTrend({ ...base, weeks: [week(100, 3)] })).toBeNull()
    expect(weekTrend({ ...base, weeks: [week(93, 0), week(100, 0)] })).toBeNull()
  })
  it('reads only real receipts from computeGrowth (unknown kinds are not counted)', () => {
    const now = new Date('2026-12-10T03:00:00Z')
    const growth = computeGrowth([
      { kind: 'listen', correct: true, assisted: false, at: new Date('2026-12-09T03:00:00Z') },
      { kind: 'repeat', correct: null, assisted: false, at: new Date('2026-12-02T03:00:00Z') },
      { kind: 'mystery', correct: null, assisted: false, at: new Date('2026-12-09T03:00:00Z') },
    ], [], now)
    const trend = weekTrend(growth)!
    expect(trend.weeks.map(item => item.total)).toEqual([0, 0, 1, 1])
    expect(trend.max).toBe(1)
  })
})
