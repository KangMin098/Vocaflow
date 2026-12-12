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
    expect(treeNext(all(120, null)).percent).toBe(0) // 재지 못한 정답률은 막대를 채우지 않는다
  })
  it('draws the bar as rate ÷ gate when only the listening gate holds the tree (bar and text agree)', () => {
    // 놀이 횟수는 다 찼다(놀이 비율 100%) — 막대는 지금 62% ÷ 문턱 70% = 89%
    expect(treeNext(all(120, 62))).toMatchObject({ stage: 3, toGo: 0, percent: 89, listenGate: { need: 70, rate: 62 } })
    expect(treeNext(all(120, 69)).percent).toBe(99) // 반올림해도 문턱 전에는 100%가 아니다
  })
  it('draws the farther condition when plays are also short', () => {
    const mixed = (rate: number): PlayGrowth => ({ ...all(50, rate), skills: { listen: { total: 120, today: 0, week: 0 }, speak: { total: 50, today: 0, week: 0 }, read: { total: 50, today: 0, week: 0 }, write: { total: 50, today: 0, week: 0 } } })
    // 놀이 비율 (1 + .5 + .5 + .5) / 4 = 63% · 정답률 55/70 = 79% → 63%
    expect(treeNext(mixed(55))).toMatchObject({ stage: 3, toGo: 150, percent: 63, listenGate: { need: 70, rate: 55 } })
    // 정답률 30/70 = 43% → 43%
    expect(treeNext(mixed(30)).percent).toBe(43)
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
  it('never shows a minus — a smaller count than the baseline reads as 0, not a loss', () => {
    const yesterday = wordsSinceYesterday({ day: 100, known: 30, base: null }, 30, 101)
    expect(yesterday.gain).toBe(0)
    expect(wordsSinceYesterday(yesterday.next, 26, 101).gain).toBe(0)
    expect(wordsSinceYesterday({ day: 100, known: 30, base: null }, 34, 101).gain).toBe(4)
  })
})
