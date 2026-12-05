// apps/web/src/lib/library/__tests__/age-band-gate.test.ts
import { describe, expect, it } from 'vitest'

import { REQUIRE_AGE_BAND_TO_PUBLISH, ageBandPublishBlock, isAgeBand } from '@/lib/library/age-band-gate'

describe('ageBandPublishBlock', () => {
  it('기본 설정은 꺼짐이라 미판정도 통과한다', () => {
    expect(REQUIRE_AGE_BAND_TO_PUBLISH).toBe(false)
    expect(ageBandPublishBlock(null)).toBeNull()
  })

  it('켜면 NULL·빈 값·모르는 값은 한국어 메시지로 막는다', () => {
    for (const v of [null, undefined, '', 'child', 'KIDS']) {
      const block = ageBandPublishBlock(v, true)
      expect(block?.error).toBe('AgeBandGate')
      expect(block?.message).toContain('연령대')
    }
  })

  it('켜도 네 칸 중 하나면 통과한다', () => {
    for (const v of ['kids', 'teen', 'all', 'adult']) {
      expect(isAgeBand(v)).toBe(true)
      expect(ageBandPublishBlock(v, true)).toBeNull()
    }
  })
})
