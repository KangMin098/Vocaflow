// apps/web/src/lib/factory/source-slots/__tests__/policy.test.ts
import { describe, expect, it } from 'vitest'

import { sourcePolicyOf } from '../policy'

describe('sourcePolicyOf', () => {
  it('학술 원천은 hold, 나머지는 keep', () => {
    for (const s of ['plos', 'europe_pmc', 'frontiers', 'elife']) expect(sourcePolicyOf(s)).toBe('hold')
    expect(sourcePolicyOf('PLOS')).toBe('hold')
    expect(sourcePolicyOf('voa')).toBe('keep')
  })
})
