// apps/web/src/lib/play-content/__tests__/growth-coach.test.ts
import { describe, expect, it } from 'vitest'
import { computeGrowth, growthCelebrations, growthMarks, nextSkillToGrow, type GrowthReceipt, type PlayGrowth } from '../growth'

const now = new Date('2026-12-10T03:00:00Z') // 목요일, 이번 주 12-07(월)~
const r = (kind: string, iso: string, correct: boolean | null = null): GrowthReceipt => ({ kind, correct, assisted: false, at: new Date(iso) })
const weekCounts = (listen: number, speak: number, read: number, write: number): PlayGrowth => ({
  skills: { listen: { total: listen, today: 0, week: listen }, speak: { total: speak, today: 0, week: speak }, read: { total: read, today: 0, week: read }, write: { total: write, today: 0, week: write } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0,
})

describe('growth coaching', () => {
  it('builds a four-week trend, oldest first, with weekly listening rates', () => {
    const g = computeGrowth([
      ...[true, true, true, true, false].map(ok => r('listen', '2026-12-08T01:00:00Z', ok)),
      r('book', '2026-11-25T01:00:00Z'), r('trace', '2026-11-12T01:00:00Z'),
    ], [], now)
    expect(g.weeks!.map(week => week.skills.listen)).toEqual([0, 0, 0, 5])
    expect(g.weeks!.map(week => week.skills.read)).toEqual([0, 1, 0, 0]) // 11-25 = 2주 전
    expect(g.weeks![3].listening).toBe(80)
    expect(g.weeks!.reduce((sum, week) => sum + week.skills.write, 0)).toBe(0) // 4주 밖
  })
  it('suggests the smallest branch this week, and nothing when branches grew evenly', () => {
    expect(nextSkillToGrow(weekCounts(8, 1, 6, 5))).toBe('speak')
    expect(nextSkillToGrow(weekCounts(0, 0, 0, 0))).toBe('listen')
    expect(nextSkillToGrow(weekCounts(6, 4, 5, 3))).toBeNull()
  })
  it('celebrates only stage or milestone rises since last seen, never on first sight', () => {
    const before = growthMarks(weekCounts(9, 0, 0, 0))
    const after = growthMarks({ ...weekCounts(12, 0, 0, 0), words: { known: 31, met: 40, next: 60, previous: 30 } })
    expect(growthCelebrations(null, after)).toEqual({ skills: [], words: null })
    expect(growthCelebrations(before, after)).toEqual({ skills: ['listen'], words: 30 })
    expect(growthCelebrations(after, after)).toEqual({ skills: [], words: null })
  })
})
