// apps/web/src/components/library/reader/__tests__/word-lookup-honorific.test.ts
import { describe, expect, it } from 'vitest'
import { isHonorific } from '../WordLookupPopover'

describe('isHonorific — 호칭은 「이름」으로 분류하지 않는다', () => {
  it('Mr·Mrs·Dr 는 마침표가 있든 없든 호칭', () => {
    for (const w of ['Mr', 'Mr.', 'Mrs', 'MRS.', 'Dr', 'dr.', 'St', 'Sir']) expect(isHonorific(w)).toBe(true)
  })
  it('사람 이름·일반 낱말은 호칭이 아님', () => {
    for (const w of ['Holmes', 'Watson', 'Baskerville', 'mister', 'drawing', '', null, undefined]) expect(isHonorific(w)).toBe(false)
  })
})
