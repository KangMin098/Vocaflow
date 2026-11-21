// apps/web/src/lib/csat/map/v5/__tests__/refer-levels.test.ts
import { describe, expect, it } from 'vitest'
import { itemTypesForCell } from '../bank'

// 지칭 규격 판정(2026-11-21 20:45): 짧은 글 refer → R1-D1 · 장문 long_reference → R1-D2
describe('지칭 단계 규칙 refer=[1] · long_reference=[2]', () => {
  it('R1-D1 은 refer, R1-D2 는 long_reference 가 정확 유형', () => {
    expect(itemTypesForCell('R1-D1')).toContain('refer')
    expect(itemTypesForCell('R1-D1')).not.toContain('long_reference')
    expect(itemTypesForCell('R1-D2')).toContain('long_reference')
    expect(itemTypesForCell('R1-D2')).not.toContain('refer')
  })
  it('고1 · 고2 기준에서도 같은 단계', () => {
    for (const basis of ['g1', 'g2'] as const) {
      const rule = { basis, byBasis: true as const }
      expect(itemTypesForCell('R1-D1', rule)).toContain('refer')
      expect(itemTypesForCell('R1-D2', rule)).toContain('long_reference')
    }
  })
  it('R1-D3 에는 어느 지칭도 정확 유형이 아니다', () => {
    expect(itemTypesForCell('R1-D3')).not.toContain('refer')
    expect(itemTypesForCell('R1-D3')).not.toContain('long_reference')
  })
})
