// apps/web/src/lib/csat/map/v5/__tests__/reach-rule.test.ts
//
// LONG_B 3단계 — 도달 최소선 규칙(스위치 CSAT_MAP_REACH_RULE 뒤 · 기본 now = 정본 그대로).
// 긴 평가 고리(_f/B_LONG_LOOP.md)에서 지도의 「도달」 이 36회 가운데 0 이던 까닭: 목표 등급의 딱 맞춘 판에 시험마다 1문항 안팎인 칸이 있어
// 응답지 3장 창에 5문항이 차지 않는다(stable_few) · 6장을 모아도 3문항이 안 된다(insufficient).
import { describe, expect, it } from 'vitest'

import type { CellMap, CellStatus } from '../cells'
import { exactCells, parseCell, type CellId } from '../definition'
import { reachRuleOf } from '../engine'
import { gapOf } from '../gap'
import { unjudgeableSays } from '../outlook-says'
import { cellBookPlan } from '../bank'

const st = (cell: CellId, n: number, correct: number, state: CellStatus['state']): CellStatus => {
  const p = parseCell(cell)!
  return { cell, task: p.task, level: p.level, n, correct, rate: n ? correct / n : null, state, guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 3 }
}
const mapOf = (cells: CellStatus[], records = 3): CellMap => ({ asOf: '2026-11-19T03:00:00.000Z', window: { rule: 'exams', from: '2026-10-01T00:00:00.000Z', records, history: 4 }, cells: Object.fromEntries(cells.map((c) => [c.cell, c])) })
const EXACT = exactCells(3, 'kice3')
const [FEW, RARE, ...REST] = EXACT
const allStableBut = (over: CellStatus[]) => mapOf([...EXACT.filter((c) => !over.some((o) => o.cell === c)).map((c) => st(c, 6, 6, 'stable')), ...over])

describe('스위치', () => {
  it('꺼짐 = now · 아는 값만 켠다', () => {
    expect(reachRuleOf({})).toBe('now')
    expect(reachRuleOf({ CSAT_MAP_REACH_RULE: 'judgeable' })).toBe('judgeable')
    expect(reachRuleOf({ CSAT_MAP_REACH_RULE: 'few_full' })).toBe('few_full')
    expect(reachRuleOf({ CSAT_MAP_REACH_RULE: 'yes' })).toBe('now')
  })
})

describe('최소선 — 문항이 적은 칸', () => {
  const map = allStableBut([st(FEW, 4, 4, 'stable_few'), st(RARE, 1, 1, 'insufficient')])
  const longMap = allStableBut([st(FEW, 4, 4, 'stable_few'), st(RARE, 2, 2, 'insufficient')]) // 6장을 모아도 그대로(시험마다 문항이 거의 없다)
  it('now(정본 그대로) — stable 이 아닌 칸이 하나라도 있으면 미충족 · unjudgeable 키 없음', () => {
    const g = gapOf(map, 3, 4, 'kice3')
    expect(g.minimumMet).toBe(false)
    expect(g).not.toHaveProperty('unjudgeable')
  })
  it('few_full — 창이 찼을 때만 stable_few 를 채운 것으로(드문 insufficient 는 여전히 막는다)', () => {
    expect(gapOf(allStableBut([st(FEW, 4, 4, 'stable_few')]), 3, 4, 'kice3', { fewFull: true, windowFull: true }).minimumMet).toBe(true)
    expect(gapOf(allStableBut([st(FEW, 4, 4, 'stable_few')]), 3, 4, 'kice3', { fewFull: true, windowFull: false }).minimumMet).toBe(false) // 응답지를 더 넣으면 늘 수 있다
    expect(gapOf(map, 3, 4, 'kice3', { fewFull: true, windowFull: true }).minimumMet).toBe(false)
  })
  it('long_window — 긴 창으로 다시 셀 때 stable 이면 채운 것', () => {
    const long = allStableBut([st(RARE, 5, 5, 'stable')])
    expect(gapOf(allStableBut([st(RARE, 2, 2, 'insufficient')]), 3, 4, 'kice3', { longMap: long }).minimumMet).toBe(true)
    expect(gapOf(allStableBut([st(RARE, 2, 2, 'insufficient')]), 3, 4, 'kice3', { longMap: allStableBut([st(RARE, 4, 4, 'stable_few')]) }).minimumMet).toBe(false)
  })
  it('judgeable — 긴 창으로도 3문항 미만인 칸은 빼고 따로 돌려준다 · 흔들림 · 비어 있음은 여전히 막는다', () => {
    const judge = { fewFull: true, windowFull: true, longMap, skipUnjudgeable: true }
    const g = gapOf(map, 3, 4, 'kice3', judge)
    expect(g.minimumMet).toBe(true)
    expect(g.unjudgeable).toEqual([RARE])
    const shaky = [st(FEW, 4, 4, 'stable_few'), st(RARE, 1, 1, 'insufficient'), st(REST[0], 6, 3, 'shaky')]
    expect(gapOf(allStableBut(shaky), 3, 4, 'kice3', { ...judge, longMap: allStableBut([...shaky.slice(0, 2), st(REST[0], 12, 6, 'shaky')]) }).minimumMet).toBe(false)
    // 창이 덜 찼으면(응답지를 더 넣으면 늘 수 있다) 빼지 않는다
    expect(gapOf(map, 3, 4, 'kice3', { ...judge, windowFull: false }).minimumMet).toBe(false)
    // 안정인 칸이 하나도 없으면 「도달」 이 아니다
    const none = mapOf(EXACT.map((c) => st(c, 1, 1, 'insufficient')))
    expect(gapOf(none, 3, 4, 'kice3', { ...judge, longMap: none }).minimumMet).toBe(false)
  })
})

describe('말 — 응답지로 확인할 수 없는 칸', () => {
  const v = { stage: 'ready', gap: { unjudgeable: ['L2-D2', 'R1-D1'] } } as never
  it('칸 이름과 함께 · 「다음 응답지로 확인」 을 약속하지 않는다 · 없으면 null', () => {
    const s = unjudgeableSays(v, (c) => `이름(${c})`)!
    expect(s).toBe('「이름(L2-D2)」, 「이름(R1-D1)」 칸은 시험마다 문항이 거의 없어 응답지로는 확인할 수 없어요 — 목표 도달은 나머지 칸과 실제 시험 점수로 봐요.')
    expect(unjudgeableSays({ stage: 'ready', gap: { unjudgeable: [] } } as never, String)).toBeNull()
    expect(unjudgeableSays({ stage: 'ready', gap: {} } as never, String)).toBeNull()
  })
})

// B_G1G2_QUALITY 남은 것 1 — 고1 · 고2(학평 등급표) 같은 장면. R1-D2 는 CELL_BOOK_PLAN 의 「교재 없는 칸」 이지만 도달 판정은 교재 계획을 보지 않는다(칸 상태만).
describe.each(['g1', 'g2'] as const)('학평 등급표 %s — 최소선', (basis) => {
  const exact = exactCells(3, basis)
  const NOBOOK = 'R1-D2' as CellId
  const allStable = (over: CellStatus[]) => mapOf([...exact.filter((c) => !over.some((o) => o.cell === c)).map((c) => st(c, 6, 6, 'stable')), ...over])
  it('전제: 3등급 딱 맞춘 판에 교재 없는 칸 R1-D2 가 있다(고2 3등급에는 없다)', () => {
    expect(cellBookPlan(basis, NOBOOK)).toBe('none')
    expect(exact.includes(NOBOOK)).toBe(basis === 'g1')
    expect(exactCells(2, basis)).toContain(NOBOOK)
  })
  it('모두 안정이면 도달 · 기준을 kice3 로 보면 판이 달라 도달이 아니다', () => {
    expect(gapOf(allStable([]), 3, 4, basis).minimumMet).toBe(true)
    expect(gapOf(allStable([]), 3, 4, 'kice3').minimumMet).toBe(false)
  })
  it('교재 없는 칸도 안정이 아니면 정본(now) 도달을 막는다 · judgeable3 는 문항이 적을 때만 빼고 reachSkipped 로 돌려준다', () => {
    const g = 2 as const // R1-D2 가 두 기준 모두 딱 맞춘 판에 있는 등급
    const ex2 = exactCells(g, basis)
    const map = mapOf([...ex2.filter((c) => c !== NOBOOK).map((c) => st(c, 6, 6, 'stable')), st(NOBOOK, 1, 1, 'insufficient')])
    const now = gapOf(map, g, 3, basis)
    expect(now.minimumMet).toBe(false)
    expect(now).not.toHaveProperty('reachSkipped')
    const j3 = gapOf(map, g, 3, basis, { fewAny: true, skipBelow: 3 })
    expect(j3.minimumMet).toBe(true)
    expect(j3.reachSkipped).toEqual([NOBOOK])
    // 문항이 모였는데 흔들리면 교재가 없어도 빼지 않고 막는다
    const shaky = mapOf([...ex2.filter((c) => c !== NOBOOK).map((c) => st(c, 6, 6, 'stable')), st(NOBOOK, 6, 3, 'shaky')])
    expect(gapOf(shaky, g, 3, basis, { fewAny: true, skipBelow: 3 })).toMatchObject({ minimumMet: false, reachSkipped: [] })
  })
})
