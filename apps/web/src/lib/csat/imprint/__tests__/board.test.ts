// apps/web/src/lib/csat/imprint/__tests__/board.test.ts
// 각인판 모델(seq 12 A4) — 막대 세 칸은 있는 기록에서 읽는다 · 간격 1 · 3 · 7 · 21일(고정 시계) · 유형 단위 병합 · 형태 차례.
import { describe, expect, it } from 'vitest'

import { mergeDissection, sameRecord } from '../../continuity'
import type { DissectionRecord, Formula } from '../../dissect'
import {
  boardOf,
  dueCells,
  filledTypes,
  isImprintMap,
  mergeImprint,
  nextDue,
  recallFormFor,
  recordRecall,
  RECALL_DAYS,
  seedImprint,
  transferCorrectTypes,
} from '../board'
import { IMPRINT_ROOTS, LEDGER_TYPE_COUNT } from '../roots'

const NOW = Date.parse('2026-12-22T09:00:00.000Z')
const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()
const take = (type: string): Formula => ({ tag: `t-${type}`, text: 'x', type, sources: ['2026#31'], from: 'theater', cases: { '2026#31': 'cue' } })
const rec = (over: Partial<DissectionRecord> = {}): DissectionRecord => ({ version: 1, seed: 1, onboarded: true, predictions: [], formulas: [], queue: [], completed: [], ...over })

describe('막대 ① ② ③ — 있는 기록에서', () => {
  it('① = 「가져갈 한 줄」 사례가 붙은 기준만(다른 원리 저장은 세지 않는다)', () => {
    const plain: Formula = { tag: 'c', text: 'y', type: 'R-GIST', sources: ['2026#20'], from: 'theater' }
    expect([...filledTypes(rec({ formulas: [take('R-BLANK'), plain] }))]).toEqual(['R-BLANK'])
  })
  it('② = 전이 phase 의 독립 첫 시도를 맞힌 유형만', () => {
    const typeOf = (r: string) => ({ a: 'R-BLANK', b: 'R-ORDER', c: 'R-VOCAB' } as Record<string, string>)[r]
    const got = transferCorrectTypes([
      { itemRef: 'a', phase: 'transfer', isCorrect: true },
      { itemRef: 'b', phase: 'transfer', isCorrect: false },
      { itemRef: 'c', phase: 'practice', isCorrect: true },
    ], typeOf)
    expect(got).toEqual(['R-BLANK'])
  })
  it('판은 원장 유형 수만큼 칸 · 만나지 않은 칸은 0(점선) · 수는 세어서', () => {
    const board = boardOf(rec({ formulas: [take('R-BLANK')] }), ['R-BLANK', 'R-ORDER'], NOW)
    expect(board.map((c) => c.root)).toEqual(IMPRINT_ROOTS.map((r) => r.id))
    const cells = board.flatMap((c) => c.cells)
    expect(cells).toHaveLength(LEDGER_TYPE_COUNT)
    const by = Object.fromEntries(cells.map((c) => [c.typeId, c]))
    expect(by['R-BLANK'].seg).toEqual([true, true, false])
    expect(by['R-BLANK'].state).toBe(2)
    expect(by['R-ORDER'].seg).toEqual([false, true, false])
    expect(by['R-GIST'].state).toBe(0)
    expect(by['R-GIST'].met).toBe(false)
  })
})

describe('차례 — 1 · 3 · 7 · 21일(고정 시계)', () => {
  it('간격 표', () => {
    expect(RECALL_DAYS).toEqual([1, 3, 7, 21])
    expect([0, 1, 2, 3, 9].map((n) => (Date.parse(nextDue(n, NOW)) - NOW) / DAY)).toEqual([1, 3, 7, 21, 21])
  })
  it('채운 유형에 첫 차례 1일 뒤 · 이미 있으면 그대로(같은 객체)', () => {
    const seeded = seedImprint(rec({ formulas: [take('R-BLANK')] }), NOW)
    expect(seeded.imprint?.['R-BLANK']).toEqual({ fills: 0, lastAt: iso(NOW), due: iso(NOW + DAY) })
    expect(seedImprint(seeded, NOW + 5 * DAY)).toBe(seeded)
    const none = rec()
    expect(seedImprint(none, NOW)).toBe(none)
  })
  it('차례 전엔 뛰지 않고 지나면 뛴다 · 떠올리면 3 → 7 → 21일 뒤로', () => {
    let r = seedImprint(rec({ formulas: [take('R-BLANK')] }), NOW)
    expect(dueCells(boardOf(r, [], NOW + DAY - 1))).toHaveLength(0)
    expect(dueCells(boardOf(r, [], NOW + DAY)).map((c) => c.typeId)).toEqual(['R-BLANK'])
    let t = NOW + DAY
    for (const days of [3, 7, 21, 21]) {
      r = recordRecall(r, 'R-BLANK', t)
      expect(Date.parse(r.imprint!['R-BLANK'].due) - t).toBe(days * DAY)
      const cell = boardOf(r, [], t).flatMap((c) => c.cells).find((c) => c.typeId === 'R-BLANK')!
      expect(cell.due).toBe(false)
      expect(cell.seg[2]).toBe(true)
      t += days * DAY
    }
    expect(r.imprint!['R-BLANK'].fills).toBe(4)
  })
  it('빈 곳 재료가 없는 유형은 차례로 세지 않는다(recallable)', () => {
    const r = seedImprint(rec({ formulas: [take('R-CHART')] }), NOW)
    expect(dueCells(boardOf(r, [], NOW + 2 * DAY, ['R-BLANK']))).toHaveLength(0)
    expect(dueCells(boardOf(r, [], NOW + 2 * DAY))).toHaveLength(1)
  })
})

describe('병합 — 유형 단위', () => {
  const a = { 'R-BLANK': { fills: 2, lastAt: iso(NOW), due: iso(NOW + 7 * DAY) }, 'R-GIST': { fills: 0, lastAt: iso(NOW), due: iso(NOW + DAY) } }
  const b = { 'R-BLANK': { fills: 1, lastAt: iso(NOW + DAY), due: iso(NOW + 4 * DAY) }, 'R-ORDER': { fills: 1, lastAt: iso(NOW), due: iso(NOW + 3 * DAY) } }
  it('횟수는 큰 쪽 · lastAt 은 늦은 쪽 · due 는 늦은 쪽의 것 · 한쪽에만 있는 유형도 남는다', () => {
    const m = mergeImprint(a, b)
    expect(m['R-BLANK']).toEqual({ fills: 2, lastAt: iso(NOW + DAY), due: iso(NOW + 4 * DAY) })
    expect(Object.keys(m).sort()).toEqual(['R-BLANK', 'R-GIST', 'R-ORDER'])
    expect(mergeImprint(b, a)).toEqual(m)
  })
  it('mergeDissection 이 imprint 를 합치고 sameRecord 가 차이를 본다', () => {
    const local = rec({ imprint: a, updatedAt: 2 })
    const server = rec({ imprint: b, updatedAt: 1 })
    const m = mergeDissection(local, server)
    expect(m.imprint?.['R-ORDER']).toBeDefined()
    expect(m.imprint?.['R-GIST']).toBeDefined()
    expect(sameRecord(m, local)).toBe(false)
    expect(sameRecord(m, { ...m })).toBe(true)
    expect(mergeDissection(rec(), rec()).imprint).toBeUndefined()
  })
  it('모양 검사 — 틀린 꼴은 거른다', () => {
    expect(isImprintMap(a)).toBe(true)
    expect(isImprintMap({ 'R-BLANK': { fills: -1, lastAt: iso(NOW), due: iso(NOW) } })).toBe(false)
    expect(isImprintMap({ 'R-BLANK': { fills: 1, lastAt: 'x', due: iso(NOW) } })).toBe(false)
    expect(isImprintMap({ 'bad key': { fills: 1, lastAt: iso(NOW), due: iso(NOW) } })).toBe(false)
    expect(isImprintMap([])).toBe(false)
  })
})

describe('형태 차례', () => {
  it('1회차 한 줄 · 2회차 오답 갈래 · 3회차 첫 걸음 — 자료가 없으면 한 줄', () => {
    expect([0, 1, 2, 3].map((n) => recallFormFor(n, { lure: true, step: true }))).toEqual(['line', 'lure', 'step', 'line'])
    expect([0, 1, 2].map((n) => recallFormFor(n))).toEqual(['line', 'line', 'line'])
    expect(recallFormFor(1, { step: true })).toBe('line')
  })
})
