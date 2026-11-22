// apps/web/src/lib/factory/source-slots/__tests__/demand-sources.test.ts
import { describe, expect, it } from 'vitest'
import { DEMAND_SOURCES, DEMAND_SOURCES_REV } from '../demand-sources'
import { SLOT_BANDS, SLOT_TYPES } from '../definition'

describe('DEMAND_SOURCES', () => {
  it('rev 와 id 고유', () => {
    expect(DEMAND_SOURCES_REV).toMatch(/^demand-sources-/)
    const ids = DEMAND_SOURCES.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9_]*$/)
  })
  it('유형은 SLOT_TYPES 안 · 수준은 SLOT_BANDS 안', () => {
    for (const d of DEMAND_SOURCES) {
      if (Array.isArray(d.types)) for (const t of d.types) expect(SLOT_TYPES).toContain(t)
      for (const b of d.bands) expect(SLOT_BANDS).toContain(b)
      expect(d.evidence.length).toBeGreaterThan(0)
    }
  })
  it('계획 미정은 null — 0 이나 NaN 으로 채우지 않는다', () => {
    for (const d of DEMAND_SOURCES) {
      for (const v of [d.books, d.passagesPerBook, d.itemsPerBook]) {
        if (v !== null) expect(Number.isInteger(v) && v > 0).toBe(true)
      }
    }
    const map = DEMAND_SOURCES.find((d) => d.id === 'learning_map')!
    expect(map.kind).toBe('map')
    expect(map.books).toBeNull()
    expect(map.itemsPerBook).toBe(16)
  })
})
