// apps/web/src/lib/vcb/compose/__tests__/meaning-provenance.test.ts
import { describe, expect, it } from 'vitest'
import { meaningProvenance } from '../meaning-provenance'

describe('meaningProvenance', () => {
  it('passes only when every word comes from a verified source', () => {
    const m = new Map<string, string | null>([
      ['a', 'ai-generated'],
      ['b', 'derivational-seed'],
    ])
    expect(meaningProvenance(['a', 'b'], m)).toMatchObject({ total: 2, verified: 2, passed: true })
  })

  it('blocks a set with any imported or missing dictionary row and counts them by source', () => {
    const m = new Map<string, string | null>([
      ['a', 'ai-generated'],
      ['b', 'imported'],
      ['c', 'imported'],
    ])
    const r = meaningProvenance(['a', 'b', 'c', 'd'], m)
    expect(r.passed).toBe(false)
    expect(r.verified).toBe(1)
    expect(r.unverified_by_source).toEqual({ imported: 2, '(none)': 1 })
  })

  it('never passes an empty set', () => {
    expect(meaningProvenance([], new Map()).passed).toBe(false)
  })
})
