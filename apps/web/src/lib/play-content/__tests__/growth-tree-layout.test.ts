// apps/web/src/lib/play-content/__tests__/growth-tree-layout.test.ts
import { describe, expect, it } from 'vitest'
import { leafCount, MAX_LEAVES, treeLayout } from '../growth-tree-layout'
import type { PlayGrowth } from '../growth'

const g = (totals: [number, number, number, number], today = 0, known = 0): PlayGrowth => ({
  skills: { listen: { total: totals[0], today, week: 0 }, speak: { total: totals[1], today: 0, week: 0 }, read: { total: totals[2], today: 0, week: 0 }, write: { total: totals[3], today: 0, week: 0 } },
  words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0,
})

describe('growth tree layout', () => {
  it('grows leaves logarithmically and caps them', () => {
    expect(leafCount(0)).toBe(0)
    expect(leafCount(1)).toBe(5)
    expect(leafCount(10)).toBeLessThan(leafCount(100))
    expect(leafCount(100000)).toBe(MAX_LEAVES)
  })
  it('makes branches longer as the child practises more, the same way every time', () => {
    const small = treeLayout(g([2, 2, 2, 2])), big = treeLayout(g([200, 2, 2, 2]))
    expect(big.branches[0].reach).toBeGreaterThan(small.branches[0].reach)
    expect(big.branches[0].leaves.length).toBeGreaterThan(small.branches[0].leaves.length)
    expect(treeLayout(g([30, 5, 9, 1]))).toEqual(treeLayout(g([30, 5, 9, 1])))
  })
  it('marks only the leaves grown today as fresh and adds one fruit per word milestone passed', () => {
    const layout = treeLayout(g([40, 0, 0, 0], 3, 35))
    expect(layout.branches[0].leaves.filter(leaf => leaf.fresh)).toHaveLength(3)
    expect(layout.branches[1].leaves).toHaveLength(0)
    expect(layout.fruits).toHaveLength(2)
  })
})
