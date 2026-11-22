// apps/web/src/lib/csat/map/v5/__tests__/plain-words.test.ts
import { describe, expect, it } from 'vitest'

import { GLOSS, PLAIN, plain, V2_GLOSS_LINE } from '../plain-words'

describe('쉬운 말 표', () => {
  it('옛말마다 다른 쉬운 말', () => {
    for (const [k, v] of Object.entries(PLAIN)) expect(v).not.toBe(k)
    expect(plain('칸')).toBe('자리')
  })
  it('처음 풀이는 「유형 × 난도 자리」 를 밝힌다', () => {
    expect(GLOSS.칸).toContain('유형 × 난도 자리')
    expect(V2_GLOSS_LINE).toContain('채울 자리')
  })
})
