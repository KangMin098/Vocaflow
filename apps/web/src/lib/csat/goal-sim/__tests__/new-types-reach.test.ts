// apps/web/src/lib/csat/goal-sim/__tests__/new-types-reach.test.ts
// 새 유형 권 미리 잼 — 가상 권 주입이 0칸 수와 배정 회차를 바꾸는가.
import { describe, expect, it } from 'vitest'

import { demandOf, emptyCells, offersOf, parseAssume, readingCells } from '../new-types-reach'

describe('가상 권 주입', () => {
  it('기준을 빼면 세 기준 모두 · 모르는 유형은 거절', () => {
    expect(parseAssume('order_choice')).toHaveLength(3)
    expect(parseAssume('long_reference:kice3')).toEqual([{ type: 'long_reference', basis: 'kice3' }])
    expect(() => parseAssume('nope:kice3')).toThrow()
  })
  it('order_choice:kice3 를 넣으면 R2-D1 · R2-D2 가 0칸에서 빠진다', () => {
    const before = emptyCells(offersOf([]), 'kice3')
    const after = emptyCells(offersOf([], parseAssume('order_choice:kice3')), 'kice3')
    expect(before).toEqual(readingCells('kice3'))
    expect(before).toEqual(expect.arrayContaining(['R2-D1', 'R2-D2']))
    expect(after).not.toContain('R2-D1')
    expect(after).not.toContain('R2-D2')
    expect(after.length).toBeLessThan(before.length)
    expect(emptyCells(offersOf([], parseAssume('order_choice:kice3')), 'g1')).toEqual(emptyCells(offersOf([]), 'g1'))
  })
  it('배정 = 짚힘 · 실제 약함 · 안정 아님 · 권 있음', () => {
    const rounds = [{ pointed: [{ cell: 'R2-D1', state: 'shaky', trulyWeak: true }, { cell: 'R2-D1', state: 'stable', trulyWeak: true }, { cell: 'R2-D1', state: 'shaky', trulyWeak: false }] }]
    expect(demandOf(rounds, offersOf([]), 'kice3')['R2-D1']).toEqual({ pointed: 3, weak: 2, assigned: 0 })
    expect(demandOf(rounds, offersOf([], parseAssume('order_choice:kice3')), 'kice3')['R2-D1']).toEqual({ pointed: 3, weak: 2, assigned: 1 })
  })
})
