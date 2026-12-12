// apps/web/src/lib/play-content/__tests__/growth-tree-next.test.ts
import { describe, expect, it } from 'vitest'
import { treeNext, wordsSinceYesterday, type PlayGrowth } from '../growth'

const all = (total: number, week: number | null): PlayGrowth => ({
  skills: { listen: { total, today: 0, week: 0 }, speak: { total, today: 0, week: 0 }, read: { total, today: 0, week: 0 }, write: { total, today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week, lastWeek: null }, daysThisWeek: 0,
})

describe('tree gauge', () => {
  it('does not claim 100% / 0 more when the listening gate holds the tree at 줄기', () => {
    const next = treeNext(all(120, 55))
    expect(next.stage).toBe(3)
    expect(next.toGo).toBe(0)
    expect(next.percent).toBeLessThan(100)
    expect(next.listenGate).toEqual({ need: 70, rate: 55 })
  })
  it('reports an unmeasured rate as null', () => {
    expect(treeNext(all(120, null)).listenGate).toEqual({ need: 70, rate: null })
  })
  it('advances once listening passes the gate', () => {
    expect(treeNext(all(120, 80))).toMatchObject({ stage: 4, nextAt: 200, listenGate: null })
  })
  it('counts plays normally below the gate stages', () => {
    expect(treeNext(all(20, null))).toMatchObject({ stage: 2, nextAt: 40, toGo: 80, percent: 50, listenGate: null })
  })
})

describe('words since yesterday', () => {
  it('sets a baseline on first visit and compares with yesterday afterwards', () => {
    const first = wordsSinceYesterday(null, 10, 100)
    expect(first.gain).toBeNull()
    const sameDay = wordsSinceYesterday(first.next, 12, 100)
    expect(sameDay.gain).toBeNull()
    const nextDay = wordsSinceYesterday(sameDay.next, 15, 101)
    expect(nextDay.gain).toBe(3)
    expect(wordsSinceYesterday(nextDay.next, 17, 101).gain).toBe(5)
  })
})
