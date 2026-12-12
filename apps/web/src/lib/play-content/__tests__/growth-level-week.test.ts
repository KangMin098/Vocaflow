// apps/web/src/lib/play-content/__tests__/growth-level-week.test.ts
import { describe, expect, it } from 'vitest'
import { seoulDay, seoulWeekStart, weekActivity, weekGoalCheer, wordsSinceLastWeek, type PlayGrowth } from '../growth'
import { levelProgress } from '../tree-species'

const growth = (weeks?: PlayGrowth['weeks']): PlayGrowth => ({
  skills: { listen: { total: 0, today: 0, week: 0 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, weeks,
})
const week = (start: number, n: [number, number, number, number]) => ({ start, skills: { listen: n[0], speak: n[1], read: n[2], write: n[3] }, listening: null })

describe('seoulWeekStart', () => {
  it('returns the Korean-time Monday of the day', () => {
    const monday = seoulDay(new Date('2026-12-07T00:30:00+09:00'))
    const sunday = seoulDay(new Date('2026-12-13T23:30:00+09:00'))
    expect(seoulWeekStart(monday)).toBe(monday)
    expect(seoulWeekStart(sunday)).toBe(monday)
    expect(seoulWeekStart(sunday + 1)).toBe(monday + 7)
  })
})

describe('levelProgress — 다음 나무 종까지 코스 진척', () => {
  const units = [{ id: 'u1', courseIds: ['c1', 'c2', 'c3', 'c4', 'c5'] }, { id: 'u2', courseIds: ['c6', 'c7', 'c8', 'c9', 'c10'] }, { id: 'u3', courseIds: ['c11'] }]
  it('counts only completed courses of this level’s units', () => {
    expect(levelProgress(['u1', 'u2'], units, ['c1', 'c2', 'c3', 'c11', 'other'])).toEqual({ done: 3, total: 10, left: 7, percent: 30 })
  })
  it('reports a finished level with nothing left', () => {
    expect(levelProgress(['u3'], units, ['c11'])).toEqual({ done: 1, total: 1, left: 0, percent: 100 })
  })
  it('does not measure when a level unit is unknown or the level has no courses', () => {
    expect(levelProgress(['u1', 'missing'], units, ['c1'])).toBeNull()
    expect(levelProgress([], units, [])).toBeNull()
    expect(levelProgress(['empty'], [{ id: 'empty', courseIds: [] }], [])).toBeNull()
  })
})

describe('weekActivity', () => {
  it('sums the four skills for this week and last week', () => {
    expect(weekActivity(growth([week(0, [1, 1, 1, 1]), week(7, [3, 2, 1, 0]), week(14, [5, 4, 3, 2])]))).toEqual({ now: 14, last: 6 })
  })
  it('is null without two weeks of records', () => {
    expect(weekActivity(growth())).toBeNull()
    expect(weekActivity(growth([week(0, [1, 0, 0, 0])]))).toBeNull()
  })
})

describe('wordsSinceLastWeek', () => {
  it('compares with the last count seen in an earlier week only', () => {
    const first = wordsSinceLastWeek(null, 50, 100)
    expect(first.gain).toBeNull()
    const sameWeek = wordsSinceLastWeek(first.next, 54, 100)
    expect(sameWeek.gain).toBeNull()
    const nextWeek = wordsSinceLastWeek(sameWeek.next, 62, 107)
    expect(nextWeek.gain).toBe(8)
    expect(wordsSinceLastWeek(nextWeek.next, 63, 107).gain).toBe(9)
  })
})

describe('weekGoalCheer — 주간 목표를 채운 주에 한 번', () => {
  it('only sets a baseline for a child seen for the first time', () => {
    expect(weekGoalCheer(null, 3, 100)).toEqual({ next: { week: 100, met: true }, cheer: false })
  })
  it('cheers once when the goal is reached, not again in the same week', () => {
    const before = weekGoalCheer({ week: 100, met: false }, 2, 100)
    expect(before.cheer).toBe(false)
    const reached = weekGoalCheer(before.next, 3, 100)
    expect(reached).toEqual({ next: { week: 100, met: true }, cheer: true })
    expect(weekGoalCheer(reached.next, 4, 100).cheer).toBe(false)
  })
  it('cheers in a new week when the goal is met there', () => {
    expect(weekGoalCheer({ week: 93, met: true }, 3, 100).cheer).toBe(true)
    expect(weekGoalCheer({ week: 93, met: true }, 1, 100)).toEqual({ next: { week: 100, met: false }, cheer: false })
  })
  it('ignores a stored week from the future', () => {
    expect(weekGoalCheer({ week: 107, met: false }, 3, 100).cheer).toBe(false)
  })
})
