// apps/web/src/lib/csat/__tests__/order-progress.test.ts
import { describe, expect, it } from 'vitest'

import { restoreOrderProgress } from '../order-progress'

const limits = { min: 10, max: 40, defaultUnits: 20 }
describe('order planning URL recovery', () => {
  it('restores step and units without affecting brand, series or volume parameters', () => {
    const url = new URL('http://localhost/admin/csat/new?series=vocab&band=3&wizard_step=3&units=25')
    expect(restoreOrderProgress(url.searchParams, limits)).toEqual({ at: 3, units: 25 })
    expect(url.searchParams.get('series')).toBe('vocab')
    expect(url.searchParams.get('band')).toBe('3')
  })
  it.each(['', '?wizard_step=9&units=0', '?wizard_step=NaN&units=1e2', '?wizard_step=-1&units=9999999999999999999'])('fails safely for absent/malformed/outdated constraints: %s', (query) => {
    expect(restoreOrderProgress(new URLSearchParams(query), limits)).toEqual({ at: 0, units: 20 })
  })
})
