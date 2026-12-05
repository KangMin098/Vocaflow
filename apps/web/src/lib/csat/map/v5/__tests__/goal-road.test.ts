// apps/web/src/lib/csat/map/v5/__tests__/goal-road.test.ts
// 묶음 0(2026-12-05) — 학습자에게 보이는 「남은 자리」 · 「먼저」 · 교재 유무는 한 출처(roadOf · cellBookOf)다.
import { describe, expect, it } from 'vitest'

import type { GoalReachView } from '../compose'
import { exactCells, type CellId } from '../definition'
import { cellBookOf, roadOf } from '../goal-evidence'

const st = (cell: CellId, n: number, correct: number, state: string) => ({ cell, n, correct, state })
function viewWith(cells: Record<string, unknown>, order: CellId[]): GoalReachView {
  return { stage: 'ready', basis: 'kice3', map: { cells }, gap: { targetGrade: 2, order: order.map((cell) => ({ cell })) }, lines: [] } as unknown as GoalReachView
}

describe('roadOf — 길 하나', () => {
  const req = exactCells(2, 'kice3')
  it('남은 자리는 필수 자리 중 안정 전 — 여유 자리(gap 에만 있는 자리)는 세지 않는다', () => {
    const marginOnly = 'R6-D4' as CellId
    expect(req).not.toContain(marginOnly)
    const v = viewWith({ [req[0]]: st(req[0], 6, 6, 'stable') }, [marginOnly, ...req])
    const r = roadOf(v, null)
    expect(r.missing.length).toBe(req.length - 1)
    expect(r.missing.map((c) => c.id)).not.toContain(marginOnly)
  })
  it('「먼저」는 길 위에 있고, 자료 없음 · 오답 없는 자리는 「먼저」가 될 수 없다', () => {
    const [a, b, c] = req
    const v = viewWith({ [a]: st(a, 0, 0, 'insufficient'), [b]: st(b, 4, 4, 'stable_few'), [c]: st(c, 6, 2, 'empty') }, [a, b, c])
    const r = roadOf(v, null)
    expect(r.firstCell).toBe(c)
    expect(r.missing.map((x) => x.id)).toContain(r.firstCell)
    expect(r.missing[0].id).toBe(a)
  })
  it('오답이 드러난 자리가 없으면 「먼저」는 없다', () => {
    const v = viewWith({}, req)
    expect(roadOf(v, null).firstCell).toBeNull()
  })
  it('길 위 이름에는 난도가 붙는다', () => {
    expect(roadOf(viewWith({}, req), null).missing.every((c) => / · 난도 \d$/.test(c.name))).toBe(true)
  })
})

describe('cellBookOf — 교재 유무 한 판정', () => {
  const cell = 'R3-D2' as CellId
  const offer = (id: string, tier: 'exact' | 'neighbor', finished = false) => ({ id, title: id, tier, finished })
  const bank = (offers: unknown[], lessons: Record<string, unknown[]> = {}) => ({ offers: { [cell]: offers }, lessons }) as never
  const v = { lines: [] } as unknown as GoalReachView
  it('정확 단 → book · 이웃 단만 → neighbor · 없음 → none · 다 마침 → done', () => {
    expect(cellBookOf(v, bank([offer('a', 'exact')], { a: [{ lessonId: 'l1', done: false }] }), cell).kind).toBe('book')
    expect(cellBookOf(v, bank([offer('n', 'neighbor')]), cell).kind).toBe('neighbor')
    expect(cellBookOf(v, bank([]), cell).kind).toBe('none')
    expect(cellBookOf(v, bank([offer('a', 'exact')], { a: [{ lessonId: 'l1', done: true }] }), cell).kind).toBe('done')
  })
})
