// apps/web/src/lib/factory/source-slots/__tests__/origins.test.ts
import { describe, expect, it } from 'vitest'
import { countsText, originKinds, type OriginKindRow } from '../origins'

const row = (p: Partial<OriginKindRow>): OriginKindRow => ({
  scope: 'all', type_id: null, type_name: null, source_kind: null, audience_level: null, oa_status: null, field: null, decade: 'unknown', n: 1, ...p,
})
const rows: OriginKindRow[] = [
  row({ source_kind: 'academic_monograph', audience_level: 'specialist', oa_status: 'closed', field: 'social', decade: '2010s', n: 3 }),
  row({ n: 1 }),
  row({ source_kind: 'trade_nonfiction', audience_level: 'general', oa_status: 'closed', field: 'humanities', decade: '1990s', n: 2 }),
  row({ scope: 'type', type_id: 'R-BLANK', type_name: '빈칸', source_kind: 'academic_monograph', n: 3 }),
  row({ scope: 'type', type_id: 'R-BLANK', type_name: '빈칸', source_kind: 'trade_nonfiction', n: 1 }),
  row({ scope: 'type', type_id: 'R-CLAIM', type_name: '주장', source_kind: 'trade_nonfiction', n: 1 }),
  row({ scope: 'type', type_id: null, n: 1 }),
  row({ scope: 'type', type_id: 'R-X', source_kind: 'web', n: 0 }),
]

describe('기출 원천 종류 집계', () => {
  it('원천 수는 scope all 만 · 판정 전은 따로 · 유형 × 종류 표', () => {
    const s = originKinds(rows)
    expect(s.origins).toBe(6)
    expect(s.unjudged).toBe(1)
    expect(s.margin.decade).toEqual({ '2010s': 3, unknown: 1, '1990s': 2 })
    expect(s.types.map((t) => t.type_id)).toEqual(['R-BLANK', 'R-CLAIM', 'unknown_type'])
    expect(s.types[0]).toMatchObject({ total: 4, kinds: { academic_monograph: 3, trade_nonfiction: 1 } })
    expect(s.columns).toEqual(['academic_monograph', 'trade_nonfiction', 'unjudged'])
  })
  it('분포 한 줄 — 큰 순 · 연대는 이름 순에 연도 모름 끝', () => {
    const s = originKinds(rows)
    expect(countsText(s.margin.source_kind)).toBe('학술 단행본 3 · 교양 논픽션 2 · 판정 전 1')
    expect(countsText(s.margin.decade, true)).toBe('1990s 2 · 2010s 3 · 연도 모름 1')
    expect(countsText({})).toBe('—')
  })
})
