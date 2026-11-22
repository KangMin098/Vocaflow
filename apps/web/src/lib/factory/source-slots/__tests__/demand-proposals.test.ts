// apps/web/src/lib/factory/source-slots/__tests__/demand-proposals.test.ts
import { describe, expect, it } from 'vitest'
import { DEMAND_PROPOSALS } from '../demand-proposals'
import { DEMAND_SOURCES } from '../demand-sources'
import { SLOT_TYPES } from '../definition'

describe('DEMAND_PROPOSALS', () => {
  it('수요원마다 하나 · 모두 DEMAND_SOURCES 에 있다', () => {
    const ids = DEMAND_PROPOSALS.map((p) => p.demandId)
    expect(new Set(ids).size).toBe(ids.length)
    expect([...ids].sort()).toEqual(DEMAND_SOURCES.map((d) => d.id).sort())
  })
  it('값은 양의 정수 또는 null · 근거 한 줄', () => {
    for (const p of DEMAND_PROPOSALS) {
      for (const v of [p.books, p.passagesPerBook, p.itemsPerBook]) if (v !== null) expect(Number.isInteger(v) && v > 0).toBe(true)
      expect(p.evidence.length).toBeGreaterThan(10)
      if (p.typeShares) {
        for (const [t, s] of Object.entries(p.typeShares)) {
          expect(SLOT_TYPES).toContain(t)
          expect(s).toBeGreaterThan(0)
        }
      }
    }
  })
  it('계획 값이 있는 칸은 제안값과 어긋나지 않는다', () => {
    for (const d of DEMAND_SOURCES) {
      const p = DEMAND_PROPOSALS.find((x) => x.demandId === d.id)!
      if (d.books !== null) expect(p.books).toBe(d.books)
      if (d.itemsPerBook !== null) expect(p.itemsPerBook).toBe(d.itemsPerBook)
      if (d.passagesPerBook !== null) expect(p.passagesPerBook).toBe(d.passagesPerBook)
    }
  })
})
