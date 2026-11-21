// apps/web/src/lib/csat/map/v5/__tests__/bank-continue.test.ts
//
// S38 §2-3(S30 §3-2) → S39 고침 — 주당 꼭지를 1~3 으로 낮춘 교재는 2주 안에 다 못 푼다. 2주 점검 뒤 계획을 다시 만들 때 그 교재가 이어지는가.
// 서버의 길(load.ts choicesOfSavedLines · server.ts chooseAfterCheck / savePlan rebuild)을 계산 함수로 그대로 밟는다:
//   ① 저장한 계획(굳은 줄) → ② 2주가 지나 그 칸의 줄이 닫힘(closed) → ③ 서버가 저장된 줄에서 고른 것을 다시 읽음(choicesOfSavedLines)
//   → ④ 점검에서 「한 주기 더」(draft edit · again) 또는 「다시 만들기」(draft rebuild) 로 새 줄
// S38 에서 결함(③ 이 닫힌 줄을 빼서 ④ 에서 교재가 사라짐)을 it.fails 로 고정했고, S39(v5-canon-1.13)에서 ③ 을 고쳐 it 으로 바꿨다.
import { describe, expect, it } from 'vitest'

import { composeGoalReach, type FrozenPlan, type GoalReachView } from '../compose'
import type { CellId } from '../definition'
import { choicesOfSavedLines } from '../load'
import { LESSON_ITEMS } from '../plan'
import { base, items, rec } from './bases.fixtures'

const P = '11111111-2222-4333-8444-555555555555'
const CELL: CellId = 'R3-D2'
const sheet = rec('e1', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3), items('R4-D3', 1, 3)])
const SAVED = '2026-11-01T03:00:00.000Z'
const freeze = (v: GoalReachView, at: string): FrozenPlan => ({ savedAt: at, goalVersionId: 1, lines: v.lines, alloc: v.alloc! })
/** 서버가 저장된 줄을 읽는 그대로 — 저장 꼴(jsonb)로 한 번 옮긴 뒤 읽는다 */
const reread = (v: GoalReachView) => choicesOfSavedLines(JSON.parse(JSON.stringify(v.lines)))

for (const perWeek of [1, 2, 3]) {
  describe(`주당 ${perWeek}꼭지 교재(8꼭지 · 2주에 ${perWeek * 2}꼭지)`, () => {
    const pick = { id: P, title: '주제 · 요지 연습', lessonsPerWeek: perWeek }
    const planned = composeGoalReach(base({ records: [sheet], choices: [{ cell: CELL, product: pick }] }))
    const frozen = freeze(planned, SAVED)
    // 2주가 지나 점검을 보는 날 — 그 칸의 첫 주기가 끝났다
    const atCheck = composeGoalReach(base({ records: [sheet], planAsOf: SAVED, frozen, asOf: '2026-11-16T03:00:00.000Z' }))
    const line = (v: GoalReachView) => v.lines.find((l) => l.cell === CELL && !l.closed)

    it('저장한 줄은 교재 줄이다 · 주당 문항 = 꼭지 × 2', () => {
      expect(planned.lines.find((l) => l.cell === CELL)).toMatchObject({ material: 'bank_product', product: pick, itemsPerWeek: perWeek * LESSON_ITEMS })
    })
    it('2주가 지나면 그 칸의 첫 주기 줄은 닫힌다(점검을 기다린다)', () => {
      expect(atCheck.checkpoints.some((c) => c.cell === CELL)).toBe(true)
      expect(atCheck.lines.find((l) => l.cell === CELL)?.closed).toBe(true)
    })
    it('주기 안에서 방법 · 분량만 고치면 교재는 그대로다(굳은 줄을 고치는 길)', () => {
      const mid = composeGoalReach(base({ records: [sheet], planAsOf: SAVED, frozen, asOf: '2026-11-05T03:00:00.000Z', choices: reread(planned), draft: { mode: 'edit' } }))
      expect(line(mid)).toMatchObject({ material: 'bank_product', product: pick })
    })
    it('서버가 다시 읽을 때 닫힌 교재 줄의 교재를 잇는다(그 칸에 열린 줄이 없을 때)', () => {
      expect(reread(atCheck).find((c) => c.cell === CELL)).toMatchObject({ product: pick })
    })
    it('점검에서 「한 주기 더」 를 고르면 같은 교재가 이어진다(남은 꼭지를 계속 푼다)', () => {
      const again = composeGoalReach(base({ records: [sheet], planAsOf: SAVED, frozen: freeze(atCheck, SAVED), asOf: '2026-11-16T03:00:00.000Z', choices: reread(atCheck), draft: { mode: 'edit', again: [CELL] } }))
      expect(line(again)).toMatchObject({ material: 'bank_product', product: pick })
    })
    it('점검 뒤 「다시 만들기」 에서도 같은 교재가 이어진다', () => {
      const rebuilt = composeGoalReach(base({ records: [sheet], planAsOf: SAVED, frozen: freeze(atCheck, SAVED), asOf: '2026-11-16T03:00:00.000Z', choices: reread(atCheck), draft: { mode: 'rebuild' } }))
      expect(line(rebuilt)).toMatchObject({ material: 'bank_product', product: pick })
    })
  })
}

describe('잇지 않는 경우', () => {
  it('그 칸에 열린 줄이 있으면 열린 줄의 고른 것만 · 기출 줄(교재 없음)은 닫히면 잇지 않는다', () => {
    const lines = [
      { cell: 'R3-D2', method: 'basic', source: 'learner', included: true, material: 'past_items', itemsPerWeek: 8 },
      { cell: 'R3-D2', method: 'basic', source: 'learner', included: true, material: 'bank_product', closed: true, product: { id: P, title: 't', lessonsPerWeek: 2 } },
      { cell: 'R2-D2', method: 'basic', source: 'learner', included: true, material: 'past_items', closed: true, itemsPerWeek: 8 },
    ]
    const got = choicesOfSavedLines(lines)
    expect(got.filter((c) => c.cell === 'R3-D2')).toHaveLength(1)
    expect(got.find((c) => c.cell === 'R3-D2')!.product).toBeUndefined()
    expect(got.some((c) => c.cell === 'R2-D2')).toBe(false)
  })
})
