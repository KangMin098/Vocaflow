// apps/web/src/lib/csat/map/v5/__tests__/reach-judgeable2.test.ts
//
// S66 ①㉣ — 도달 판정 judgeable2 = 칸 조건 judgeable + 점수 조건 「최근 두 장 연속 목표 등급 이상」(스위치 CSAT_MAP_REACH_RULE=judgeable2).
// 정본(now)과 다른 값은 그대로 · 칸 상태 · 채울 칸은 바뀌지 않고 reached 만 바뀐다.
import { describe, expect, it } from 'vitest'

import { twoInRowMet } from '../compose'
import { reachRuleOf, REACH_RULES } from '../engine'

const s = (grade: number | null, total: number | null = null) => ({ grade, total })

describe('twoInRowMet — 최근 두 기록 모두 목표 등급 이상', () => {
  it('둘 다 목표 이상이면 true · 하나라도 아래면 false', () => {
    expect(twoInRowMet([s(3), s(2)], 2)).toBe(false)
    expect(twoInRowMet([s(2), s(2)], 2)).toBe(true)
    expect(twoInRowMet([s(1), s(2)], 2)).toBe(true)
    expect(twoInRowMet([s(2), s(3)], 2)).toBe(false)
  })
  it('가장 최근 둘만 본다(그 앞은 보지 않는다)', () => {
    expect(twoInRowMet([s(5), s(2), s(2)], 2)).toBe(true)
    expect(twoInRowMet([s(2), s(2), s(4)], 2)).toBe(false)
  })
  it('기록이 없으면 null(모름) · 하나뿐이면 false(확인 중)', () => {
    expect(twoInRowMet([], 2)).toBeNull()
    expect(twoInRowMet([s(1)], 2)).toBe(false)
  })
  it('등급이 없으면 원점수로 등급을 낸다 · 그것도 없으면 모름', () => {
    expect(twoInRowMet([s(null, 95), s(null, 92)], 1)).toBe(true)
    expect(twoInRowMet([s(2), s(null, null)], 2)).toBeNull()
  })
})

describe('스위치 값', () => {
  it('judgeable2 는 고를 수 있는 값 · 모르는 값 · 없음은 정본(now)', () => {
    expect(REACH_RULES).toContain('judgeable2')
    expect(reachRuleOf({ CSAT_MAP_REACH_RULE: 'judgeable2' })).toBe('judgeable2')
    expect(reachRuleOf({ CSAT_MAP_REACH_RULE: 'nope' })).toBe('now')
    expect(reachRuleOf({})).toBe('now')
  })
})

describe('judgeable3 — 세 기록 연속(지시판 B 3번 권고)', () => {
  it('inRowMet k=3: 최근 셋 모두 목표 이상일 때만', async () => {
    const { inRowMet } = await import('../compose')
    expect(inRowMet([s(2), s(2), s(2)], 2, 3)).toBe(true)
    expect(inRowMet([s(3), s(2), s(2), s(2)], 2, 3)).toBe(true) // 앞의 넷째는 보지 않음 — 셋만
    expect(inRowMet([s(3), s(2), s(2)], 2, 3)).toBe(false)
    expect(inRowMet([s(2), s(3), s(2)], 2, 3)).toBe(false)
    expect(inRowMet([s(2), s(2)], 2, 3)).toBe(false) // 둘뿐 = 확인 중
    expect(inRowMet([], 2, 3)).toBeNull()
  })
  it('스위치 값 judgeable3', () => {
    expect(REACH_RULES).toContain('judgeable3')
    expect(reachRuleOf({ CSAT_MAP_REACH_RULE: 'judgeable3' })).toBe('judgeable3')
  })
})

describe('같은 회차를 다시 넣으면 연속에 한 번만(F 17단계)', () => {
  it('distinctExamScores: 같은 회차는 가장 최근 하나 · 회차 없는 기록은 그대로', async () => {
    const { distinctExamScores, inRowMet } = await import('../compose')
    const rows = [{ grade: 2, total: null, examId: 'H2603G1' }, { grade: 2, total: null, examId: 'H2603G1' }, { grade: 2, total: null, examId: 'H2603G1' }]
    expect(distinctExamScores(rows)).toHaveLength(1)
    expect(inRowMet(distinctExamScores(rows), 2, 3)).toBe(false)
    const mixed = [{ grade: 2, total: null, examId: 'A' }, { grade: 3, total: null }, { grade: 2, total: null, examId: 'A' }, { grade: 2, total: null, examId: 'B' }]
    expect(distinctExamScores(mixed).map((r) => r.examId ?? '-')).toEqual(['-', 'A', 'B'])
  })
})
