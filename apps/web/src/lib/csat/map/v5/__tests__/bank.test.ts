// apps/web/src/lib/csat/map/v5/__tests__/bank.test.ts
// 교재 은행과 학습지도를 잇는 길(S25 §1 · F1 §3 K4). 시각은 전부 주입.
//   · 채울 칸 → 공장 유형: 정본 v5 의 유형 평균 단계로만(학습지도가 계산 · 공장은 칸을 모른다)
//   · 품목을 놓은 줄: material = bank_product · 주당 문항 = 주당 꼭지 × 2 · 품목이 없으면 줄이 지금과 같다
//   · 품목의 풀이(꼭지 완료)는 진행률에만 — 칸 상태 · 채울 칸 · 점검은 그대로(판정에 넣지 않는다)

import { describe, expect, it } from 'vitest'

import { itemTypesForCell, lessonRowsOf, offerFitsCell, offerOf, weekTasksOf, type BankOffer } from '../bank'
import { composeGoalReach, frozenPlanOf, type ComposeInput, type FrozenPlan, type GoalReachView } from '../compose'
import type { CellId } from '../definition'
import { planLines, productPickOf } from '../plan'
import { base, items, rec } from './bases.fixtures'

const P = '11111111-2222-4333-8444-555555555555'
const L = (n: number) => `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`
const offerRow = (over: Record<string, unknown> = {}) => ({ id: P, title: '주제 · 요지 연습 1', basis: 'kice3', map_task: 'R3', item_types: ['topic', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: '3.120', edition: 1, ...over })

describe('채울 칸 → 공장 유형(유형 평균 단계)', () => {
  it('R3-D2 = 주제 · 요지 · 주장(제목은 평균 단계 3 이라 아니다) · R4-D3 = 함축 · 빈칸은 R4-D4', () => {
    expect(itemTypesForCell('R3-D2').sort()).toEqual(['claim', 'main_point', 'topic'])
    expect(itemTypesForCell('R3-D3')).toContain('title')
    expect(itemTypesForCell('R4-D3')).toEqual(['implication'])
    expect(itemTypesForCell('R4-D4')).toContain('blank')
    expect(itemTypesForCell('L1-D1')).toEqual([])
  })
  it('품목은 기준 · 과제가 같고 모든 유형이 그 칸에 닿을 때만 그 칸의 것이다', () => {
    const o = offerOf(offerRow())!
    expect(offerFitsCell(o, 'kice3', 'R3-D2')).toBe(true)
    expect(offerFitsCell(o, 'g1', 'R3-D2')).toBe(false)
    expect(offerFitsCell(o, 'kice3', 'R3-D3')).toBe(false)
    expect(offerFitsCell(offerOf(offerRow({ item_types: ['topic', 'title'] }))!, 'kice3', 'R3-D2')).toBe(false)
  })
  it('꼴이 맞지 않는 행은 버린다', () => {
    expect(offerOf(offerRow({ id: 'x' }))).toBeNull()
    expect(offerOf(offerRow({ passage_band: 'mid' }))).toBeNull()
    expect(offerOf(offerRow({ item_types: [] }))).toBeNull()
    expect(offerOf(offerRow())!.passageVlAvg).toBeCloseTo(3.12)
  })
})

describe('계획 줄의 품목', () => {
  const pick = { id: P, title: '주제 · 요지 연습 1', lessonsPerWeek: 3 }
  it('품목이 없으면 줄이 지금과 같다(키도 더하지 않는다)', () => {
    const [line] = planLines([{ cell: 'R3-D2' }])
    expect(line).toEqual({ cell: 'R3-D2', method: 'basic', material: 'past_items', itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'baseline', included: true })
  })
  it('품목을 놓으면 material = bank_product · 주당 문항 = 꼭지 × 2 · 학습자가 고른 줄', () => {
    const [line] = planLines([{ cell: 'R3-D2' }], [{ cell: 'R3-D2', product: pick, itemsPerWeek: 30 }])
    expect(line).toMatchObject({ material: 'bank_product', product: pick, itemsPerWeek: 6, source: 'learner' })
  })
  it('주당 꼭지 수는 1~4 · 품목 값이 온전하지 않으면 기출 그대로', () => {
    expect(productPickOf({ ...pick, lessonsPerWeek: 5 })).toBeNull()
    expect(productPickOf({ ...pick, lessonsPerWeek: 0 })).toBeNull()
    expect(productPickOf({ ...pick, id: 'not-uuid' })).toBeNull()
    expect(planLines([{ cell: 'R3-D2' }], [{ cell: 'R3-D2', product: { ...pick, title: '' } }])[0].material).toBe('past_items')
  })
  it('굳은 계획에서 다시 읽어도 품목이 남는다 · 깨진 품목 값은 기출 줄로 읽는다', () => {
    const lines = [{ cell: 'R3-D2', method: 'basic', material: 'bank_product', product: pick, itemsPerWeek: 6, weeks: 2, check: 'biweekly', source: 'learner', included: true },
      { cell: 'R2-D2', method: 'basic', material: 'bank_product', product: { id: 'x' }, itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'baseline', included: true }]
    const f = frozenPlanOf({ lines, allocation: {}, goalVersionId: 1, savedAt: '2026-11-01T03:00:00.000Z' })
    expect(f.lines[0]).toMatchObject({ material: 'bank_product', product: pick })
    expect(f.lines[1].material).toBe('past_items')
    expect(f.lines[1]).not.toHaveProperty('product')
  })
})

describe('꼭지 완료는 진행률에만 — 칸 상태 · 채울 칸 · 점검은 그대로', () => {
  const sheet = rec('e1', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3)])
  const pick = { id: P, title: '주제 · 요지 연습 1', lessonsPerWeek: 2 }
  const first = composeGoalReach(base({ records: [sheet], choices: [{ cell: 'R3-D2', product: pick }] }))
  const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
  const planned = (over: Partial<ComposeInput> = {}) => composeGoalReach(base({ records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-03T03:00:00.000Z', ...over }))
  const core = (v: GoalReachView) => ({ map: v.map, gap: v.gap, checkpoints: v.checkpoints, checkDue: v.checkDue, lines: v.lines, alloc: v.alloc, guidance: v.guidance })

  it('품목을 놓은 줄이 계획에 있다', () => {
    expect(first.lines.find((l) => l.cell === 'R3-D2')).toMatchObject({ material: 'bank_product', itemsPerWeek: 4 })
  })
  it('꼭지를 마쳐도 지도 · 채울 칸 · 계획 줄 · 점검은 한 글자도 바뀌지 않는다', () => {
    const none = planned()
    const two = planned({ lessonsDone: [{ cell: 'R3-D2', at: '2026-11-02T05:00:00.000Z' }, { cell: 'R3-D2', at: '2026-11-03T01:00:00.000Z' }] })
    expect(core(two)).toEqual(core(none))
  })
  it('그 주에 마친 꼭지 수가 그 줄의 진행 — 주당 꼭지 수를 다 마치면 한 것', () => {
    const one = planned({ lessonsDone: [{ cell: 'R3-D2', at: '2026-11-02T05:00:00.000Z' }] })
    expect(one.progress!.cells.find((c) => c.cell === 'R3-D2')).toEqual({ cell: 'R3-D2', done: false, lessons: { done: 1, planned: 2 } })
    const two = planned({ lessonsDone: [{ cell: 'R3-D2', at: '2026-11-02T05:00:00.000Z' }, { cell: 'R3-D2', at: '2026-11-03T01:00:00.000Z' }] })
    expect(two.progress!.cells.find((c) => c.cell === 'R3-D2')).toEqual({ cell: 'R3-D2', done: true, lessons: { done: 2, planned: 2 } })
    expect(two.progress!.done).toBe(1)
  })
  it('품목을 놓은 줄의 「한 것 표시」 는 세지 않는다 · 다른 주에 마친 꼭지는 이번 주에 세지 않는다', () => {
    const v = planned({ done: [{ cell: 'R3-D2', week: 1, done: true }], lessonsDone: [{ cell: 'R3-D2', at: '2026-10-20T05:00:00.000Z' }] })
    expect(v.progress!.cells.find((c) => c.cell === 'R3-D2')).toEqual({ cell: 'R3-D2', done: false, lessons: { done: 0, planned: 2 } })
  })
  it('품목이 없는 줄은 지금처럼 「한 것 표시」 로 센다(lessons 키 없음)', () => {
    const v = planned({ done: [{ cell: 'R2-D2', week: 1, done: true }] })
    expect(v.progress!.cells.find((c) => c.cell === 'R2-D2')).toEqual({ cell: 'R2-D2', done: true })
  })
})

describe('「이번 주에 할 것」', () => {
  const outline = Array.from({ length: 8 }, (_, i) => ({ unit_id: 'u', unit_no: i < 4 ? 1 : 2, item_type: i < 4 ? 'topic' : 'main_point', lesson_id: L(i + 1), lesson_no: (i % 4) + 1, est_minutes: 9, item_count: 2 }))
  const progress = [{ lesson_id: L(1), done: true, correct: 2, attempted: 2, last_at: '2026-11-02T05:00:00.000Z' }]
  const rows = lessonRowsOf(outline, progress)
  const pick = { id: P, title: '주제 · 요지 연습 1', lessonsPerWeek: 3 }
  const lines = planLines([{ cell: 'R3-D2' }, { cell: 'R2-D2' }], [{ cell: 'R3-D2', product: pick }])
  it('품목이 놓인 줄이 없으면 null(화면이 지금과 같다)', () => {
    expect(weekTasksOf(planLines([{ cell: 'R3-D2' }]), { cells: [{ cell: 'R3-D2' as CellId }] }, {})).toBeNull()
  })
  it('품목 줄 = 이번 주 남은 수만큼의 다음 꼭지 · 아닌 줄 = 앱 밖에서 · 문항 수', () => {
    const t = weekTasksOf(lines, { cells: [{ cell: 'R3-D2', lessons: { done: 1, planned: 3 } }, { cell: 'R2-D2' }] }, { [P]: rows })!
    expect(t[0]).toMatchObject({ kind: 'bank', perWeek: 3, doneThisWeek: 1, total: 8, finished: 1 })
    expect(t[0].kind === 'bank' && t[0].next.map((n) => n.lessonId)).toEqual([L(2), L(3)])
    expect(t[1]).toEqual({ kind: 'outside', cell: 'R2-D2', itemsPerWeek: 8 })
  })
  it('차례는 단원 · 꼭지 순 · 진행을 붙인다', () => {
    expect(rows.map((r) => [r.unitNo, r.lessonNo])).toEqual([[1, 1], [1, 2], [1, 3], [1, 4], [2, 1], [2, 2], [2, 3], [2, 4]])
    expect(rows[0]).toMatchObject({ done: true, correct: 2, lastAt: '2026-11-02T05:00:00.000Z' })
    expect(rows[1]).toMatchObject({ done: false, attempted: 0, lastAt: null })
  })
})

// 형만 쓰는 import 가 빠지지 않게
export type { BankOffer }
