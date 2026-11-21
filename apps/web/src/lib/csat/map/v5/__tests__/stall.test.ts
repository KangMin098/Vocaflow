// apps/web/src/lib/csat/map/v5/__tests__/stall.test.ts
//
// S52 — 전망 중간 신호 「채울 칸이 두 주기째 줄지 않음」(stall.ts · 스위치 CSAT_MAP_OUTLOOK_STALL 뒤).
// 가짜 경고를 만들지 않는 조건: 이력 부족(끝난 주기 < 2) · 주기에 응답지 없음 · 한 번이라도 줄어듦 · 최근 두 장 중 하나라도 목표 이상 · 같은 주기 재조회.
import { describe, expect, it } from 'vitest'

import { composeGoalReach, type FrozenPlan } from '../compose'
import { outlookStallOn } from '../engine'
import type { Grade } from '../definition'
import { careOf, outlookSays } from '../outlook-says'
import { stallOf, stallSays, type StallInput } from '../stall'
import { base, EXAMS, sheetOf } from './bases.fixtures'

const P = '2026-10-01T03:00:00.000Z'
const d = (n: number) => new Date(Date.parse('2026-10-01T00:00:00.000Z') + n * 86_400_000).toISOString()
const input = (over: Partial<StallInput> = {}): StallInput => ({
  planAsOf: P, asOf: d(60), sheetTimes: [d(30), d(44), d(58)], targetGrade: 3,
  scores: [{ takenAt: d(44), grade: 5 }, { takenAt: d(58), grade: 4 }],
  countAt: () => 6, ...over,
})

describe('stallOf — 조건', () => {
  it('가장 최근 응답지에서 14일씩 거슬러 잡은 두 주기 · 주기마다 응답지 · 칸 수 그대로 · 최근 두 장 목표 아래 → 선다', () => {
    const asked: string[] = []
    const s = stallOf(input({ countAt: (at) => { asked.push(at); return 6 } }))
    expect(s).toEqual({ counts: [6, 6, 6], since: '2026-10-31', until: '2026-11-28' })
    expect(asked).toEqual([d(30), d(44), d(58)])
    expect(stallSays(s!)).toBe('채울 칸이 두 주기째 줄지 않았어요(2026-10-31 ~ 2026-11-28 · 6 → 6 → 6칸) — 그동안 응답지를 넣었고 최근 두 장 모두 목표 등급 아래예요. 방법이나 분량을 손볼 때예요')
  })
  it('늘어도 선다 · 한 번이라도 줄었거나 0 이면 서지 않는다', () => {
    const seq = (xs: number[]) => { let i = 0; return () => xs[i++] }
    expect(stallOf(input({ countAt: seq([5, 6, 7]) }))?.counts).toEqual([5, 6, 7])
    expect(stallOf(input({ countAt: seq([6, 5, 6]) }))).toBeNull()
    expect(stallOf(input({ countAt: seq([6, 6, 5]) }))).toBeNull()
    expect(stallOf(input({ countAt: () => 0 }))).toBeNull()
  })
  it('이력 부족 — 계획 없음 · 첫 주기가 계획보다 앞(계획 뒤 두 주기가 안 됨) · 응답지 없음', () => {
    expect(stallOf(input({ planAsOf: null }))).toBeNull()
    expect(stallOf(input({ sheetTimes: [d(10), d(24)] }))).toBeNull()
    expect(stallOf(input({ sheetTimes: [] }))).toBeNull()
    expect(stallOf(input({ sheetTimes: [d(30), d(44), d(58)], asOf: d(50) }))).toBeNull() // 지금 이후의 응답지는 없는 것(마지막 = d44 → 첫 주기가 계획 앞)
  })
  it('첫 주기에 응답지가 없으면 서지 않는다(칸이 줄 수 없었다)', () => {
    expect(stallOf(input({ sheetTimes: [d(30), d(58)] }))).toBeNull()
  })
  it('최근 두 장 가운데 하나라도 목표 이상 · 등급 있는 기록이 하나뿐이면 서지 않는다', () => {
    expect(stallOf(input({ scores: [{ takenAt: d(44), grade: 5 }, { takenAt: d(58), grade: 3 }] }))).toBeNull()
    expect(stallOf(input({ scores: [{ takenAt: d(44), grade: 2 }, { takenAt: d(58), grade: 5 }] }))).toBeNull()
    expect(stallOf(input({ scores: [{ takenAt: d(58), grade: 5 }] }))).toBeNull()
    expect(stallOf(input({ scores: [{ takenAt: d(44), grade: null }, { takenAt: d(58), grade: 5 }] }))).toBeNull()
  })
  it('새 응답지 없이 다시 열거나 날이 지나도 같은 값 · 새 응답지가 오면 그것으로 다시 센다', () => {
    const a = stallOf(input())
    expect(stallOf(input({ asOf: d(58) }))).toEqual(a)
    expect(stallOf(input({ asOf: d(90) }))).toEqual(a)
    expect(stallOf(input({ asOf: d(73), sheetTimes: [d(30), d(44), d(58), d(72)], scores: [{ takenAt: d(44), grade: 5 }, { takenAt: d(58), grade: 4 }, { takenAt: d(72), grade: 3 }] }))).toBeNull()
  })
})

describe('compose · 화면 말 — 스위치 뒤', () => {
  const goal = { targetGrade: 3 as const, targetDate: '2027-03-20', weeklyMinutes: 300, versionId: 1 }
  const weak: [`${string}-D${number}`, number, number][] = [['R3-D2', 1, 4], ['R2-D2', 1, 4], ['V2-D2', 1, 4]]
  const s0 = sheetOf('kice3', 3, 's0', '2026-09-28', weak as never)
  const s1 = sheetOf('kice3', 3, 's1', '2026-10-15', weak as never)
  const s2 = sheetOf('kice3', 3, 's2', '2026-10-29', weak as never)
  const records = [s0, s1, s2]
  const scores: { takenAt: string; total: number; grade: Grade; source: 'sheet' }[] = [{ takenAt: s0.takenAt, total: 62, grade: 4, source: 'sheet' }, { takenAt: s1.takenAt, total: 58, grade: 5, source: 'sheet' }, { takenAt: s2.takenAt, total: 61, grade: 4, source: 'sheet' }]
  const first = composeGoalReach(base({ records: [s0], scores: scores.slice(0, 1), exams: EXAMS, goal, asOf: P }))
  const frozen: FrozenPlan = { savedAt: P, goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
  const view = (outlookStall: boolean, sc = scores) => composeGoalReach(base({ records, scores: sc, exams: EXAMS, goal, planAsOf: P, frozen, asOf: '2026-10-30T03:00:00.000Z', ...(outlookStall ? { outlookStall } : {}) }))
  it('스위치가 꺼지면 키도 없다 · 켜지면 같은 칸 수로 선다 · 관리 고리의 한 줄', () => {
    expect(outlookStallOn({})).toBe(false)
    expect(outlookStallOn({ CSAT_MAP_OUTLOOK_STALL: '1' })).toBe(true)
    const off = view(false)
    expect('stall' in off).toBe(false)
    expect(careOf(off).map((c) => c.why)).not.toContain('stalled')
    const on = view(true)
    expect(on.stall).toBeDefined()
    expect(on.stall!.counts[2]).toBeGreaterThan(0)
    expect(on.stall!.counts[1]).toBeGreaterThanOrEqual(on.stall!.counts[0])
    expect(careOf(on).map((c) => c.why)).toContain('stalled')
    expect(outlookSays(on, 3)!.reasons).toContain(stallSays(on.stall!))
    // 계산값(전망 · 채울 칸)은 스위치와 상관없이 같다
    expect(on.outlook).toEqual(off.outlook)
    expect(on.gap?.order).toEqual(off.gap?.order)
  })
  it('켜져도 최근 응답지가 목표 등급이면 서지 않는다', () => {
    expect(view(true, [...scores.slice(0, 2), { ...scores[2], total: 72, grade: 3 }]).stall).toBeUndefined()
  })
})
