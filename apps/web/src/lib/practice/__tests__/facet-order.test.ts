// apps/web/src/lib/practice/__tests__/facet-order.test.ts
import { describe, expect, it } from 'vitest'
import { orderFacetsByNeed } from '../facet-order'

describe('orderFacetsByNeed', () => {
  it('통과율 낮은 면 먼저, 안 해 본 면은 뒤, 동률은 원래 순서', () => {
    const p: Record<string, { passed: number; tried: number } | null> = {
      a: null,
      b: { passed: 9, tried: 10 },
      c: { passed: 2, tried: 10 },
      d: { passed: 0, tried: 0 },
      e: { passed: 1, tried: 5 },
    }
    expect(orderFacetsByNeed(['a', 'b', 'c', 'd', 'e'], (f) => p[f])).toEqual(['c', 'e', 'b', 'a', 'd'])
  })
  it('기록이 없으면 원래 순서 유지', () => {
    expect(orderFacetsByNeed(['x', 'y', 'z'], () => null)).toEqual(['x', 'y', 'z'])
  })
})
