// apps/web/src/lib/csat/map/v5/__tests__/edition-kept-says.test.ts
//
// 하던 판이 닫혔을 때 계획 표의 한 줄 — 새 판 이름이 하던 판과 같으면 괄호를 빼고(차이가 안 보이므로) 다를 때만 붙인다(F 18:00).
import { describe, expect, it } from 'vitest'

import { editionKeptPlanSays } from '../edition'

describe('editionKeptPlanSays', () => {
  it('이름이 다르면 새 판 이름을 괄호로', () => {
    expect(editionKeptPlanSays('새 이름', '옛 이름')).toBe('이 교재는 새 판이 나왔어요(「새 이름」) — 하던 판을 끝까지 풀 수 있어요.')
  })
  it('이름이 같으면 괄호 없이', () => {
    expect(editionKeptPlanSays('고3 · 수능 내용 일치 2주(원장 구간)', '고3 · 수능 내용 일치 2주(원장 구간)')).toBe('이 교재는 새 판이 나왔어요 — 하던 판을 끝까지 풀 수 있어요.')
  })
  it('새 판 이름을 모르면 괄호 없이', () => {
    expect(editionKeptPlanSays(null, '옛 이름')).not.toContain('「')
  })
})
