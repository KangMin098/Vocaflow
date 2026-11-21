// apps/web/src/lib/csat/map/v5/__tests__/refer-levels.test.ts
import { describe, expect, it } from 'vitest'
import { itemTypesForCell } from '../bank'

describe('지칭 유형 단계 규칙 refer=[1,2]', () => {
  it('long_reference(지칭) 가 R1-D1 과 R1-D2 둘 다에 닿는다', () => {
    for (const cell of ['R1-D1', 'R1-D2'] as const) {
      const types = itemTypesForCell(cell)
      expect(types).toContain('long_reference')
    }
  })
  it('R1-D3 에는 닿지 않는다', () => {
    expect(itemTypesForCell('R1-D3')).not.toContain('long_reference')
  })
})
