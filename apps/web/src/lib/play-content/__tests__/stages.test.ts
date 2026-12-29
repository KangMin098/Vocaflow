// apps/web/src/lib/play-content/__tests__/stages.test.ts
import { describe, expect, it } from 'vitest'
import { PLAY_STAGES, STAGE_INFO, bookPickIsland, readingEndPoint, stageLabelKo, stageOf, type EndPointReadAttempt } from '../stages'
import { PLAY_AGE_KO } from '../scope'

describe('stageOf (PLAY_METHOD_ALIGNMENT §3.1)', () => {
  it('island boundaries: 1 → 가, 2~3 → 나, 4~5 → 다, 6 → 라', () => {
    expect([1, 2, 3, 4, 5, 6].map(stageOf)).toEqual(['가', '나', '나', '다', '다', '라'])
  })
  it('open sea → 라', () => {
    expect(stageOf('open-sea')).toBe('라')
  })
  it('out of range clamps to the nearest end; unknown → null', () => {
    expect(stageOf(0)).toBe('가')
    expect(stageOf(-3)).toBe('가')
    expect(stageOf(7)).toBe('라')
    expect(stageOf(3.9)).toBe('나')
    expect(stageOf(null)).toBeNull()
    expect(stageOf(undefined)).toBeNull()
    expect(stageOf(Number.NaN)).toBeNull()
  })
  it('table: daily minutes 15·20·25·30, book-first only for 다·라, course + book = daily', () => {
    expect(PLAY_STAGES.map(stage => STAGE_INFO[stage].dailyMinutes)).toEqual([15, 20, 25, 30])
    expect(PLAY_STAGES.map(stage => STAGE_INFO[stage].order)).toEqual(['course-first', 'course-first', 'book-first', 'book-first'])
    for (const stage of PLAY_STAGES) expect(STAGE_INFO[stage].courseMinutes + STAGE_INFO[stage].bookMinutes).toBe(STAGE_INFO[stage].dailyMinutes)
  })
  it('guardian labels and audience', () => {
    expect(stageLabelKo('나')).toBe('나. 글 깨치기 · 섬 2~3')
    expect(PLAY_AGE_KO).toBe('5세~초4')
  })
})

describe('readingEndPoint (§3.1 끝 지점)', () => {
  const read = (at: string, extra: Partial<EndPointReadAttempt> = {}): EndPointReadAttempt => ({ at, storyLevel: 3, mode: 'alone', correct: 2, total: 3, ...extra })
  it('two passing days out of the latest three → reached', () => {
    const result = readingEndPoint([read('2026-12-10T01:00:00Z'), read('2026-12-11T01:00:00Z', { correct: 1 }), read('2026-12-12T01:00:00Z')])
    expect(result).toEqual({ reached: true, days: 3, passedDays: 2 })
  })
  it('only one passing day out of three → not reached', () => {
    expect(readingEndPoint([read('2026-12-10T01:00:00Z'), read('2026-12-11T01:00:00Z', { correct: 1 }), read('2026-12-12T01:00:00Z', { correct: 0 })]).reached).toBe(false)
  })
  it('same KST day counted once — rereading cannot fill days', () => {
    const result = readingEndPoint([read('2026-12-12T01:00:00Z'), read('2026-12-12T05:00:00Z'), read('2026-12-12T14:59:00Z')])
    expect(result).toEqual({ reached: false, days: 1, passedDays: 1 })
    // 12-12T15:00Z = KST 12-13 00:00 — a different day
    expect(readingEndPoint([read('2026-12-12T14:59:00Z'), read('2026-12-12T15:00:00Z')]).reached).toBe(true)
  })
  it('only the latest three days are seen', () => {
    const old = [read('2026-12-01T01:00:00Z'), read('2026-12-02T01:00:00Z')]
    const recent = [read('2026-12-10T01:00:00Z', { correct: 0 }), read('2026-12-11T01:00:00Z', { correct: 0 }), read('2026-12-12T01:00:00Z')]
    expect(readingEndPoint([...old, ...recent])).toEqual({ reached: false, days: 3, passedDays: 1 })
  })
  it('level below 3, not alone, unknown level, fewer than 3 questions or bad counts are not counted', () => {
    const days = ['2026-12-10T01:00:00Z', '2026-12-11T01:00:00Z']
    for (const extra of [{ storyLevel: 2 }, { mode: 'together' }, { storyLevel: null }, { total: 2, correct: 2 }, { correct: 4 }, { correct: -1 }] as Partial<EndPointReadAttempt>[]) {
      expect(readingEndPoint(days.map(at => read(at, extra)))).toEqual({ reached: false, days: 0, passedDays: 0 })
    }
    expect(readingEndPoint([read('not a date'), read('2026-12-11T01:00:00Z')])).toEqual({ reached: false, days: 1, passedDays: 1 })
    expect(readingEndPoint([read('2026-12-10T01:00:00Z', { storyLevel: 4 }), read('2026-12-11T01:00:00Z')]).reached).toBe(true)
  })
  it('no evidence → not reached', () => {
    expect(readingEndPoint([])).toEqual({ reached: false, days: 0, passedDays: 0 })
  })
})

describe('책 고르기의 섬(7차)', () => {
  it('섬을 모르면 섬 1(구간 가), 알면 그대로', () => {
    expect(bookPickIsland(undefined)).toBe(1)
    expect(bookPickIsland(null)).toBe(1)
    expect(bookPickIsland(Number.NaN)).toBe(1)
    expect(stageOf(bookPickIsland(undefined))).toBe('가')
    expect(bookPickIsland(3)).toBe(3)
    expect(bookPickIsland(6)).toBe(6)
  })
})
