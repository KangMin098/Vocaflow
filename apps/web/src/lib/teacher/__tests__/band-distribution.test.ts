// apps/web/src/lib/teacher/__tests__/band-distribution.test.ts
import { describe, expect, it } from 'vitest'

import { buildBandDistribution } from '../band-distribution'

describe('buildBandDistribution', () => {
  it('빈 학급은 total 0', () => {
    const d = buildBandDistribution([])
    expect(d.total).toBe(0)
    expect(d.max).toBe(0)
    expect(d.bands).toContain('unset')
    expect(d.levels).toContain('none')
  })

  it('구간 × 칸으로 모으고 모르는 값은 unset/none 으로', () => {
    const d = buildBandDistribution([
      { band: 'middle', level: 4, n: 3 },
      { band: 'middle', level: 4, n: 1 },
      { band: 'high', level: null, n: 2 },
      { band: 'weird', level: 99, n: 1 },
      { band: null, level: 2, n: 0 },
    ])
    expect(d.total).toBe(7)
    expect(d.counts.middle['4']).toBe(4)
    expect(d.counts.high.none).toBe(2)
    expect(d.counts.unset.none).toBe(1)
    expect(d.bandTotals.middle).toBe(4)
    expect(d.levelTotals.none).toBe(3)
    expect(d.max).toBe(4)
  })
})
