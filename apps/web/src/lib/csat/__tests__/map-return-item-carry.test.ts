// apps/web/src/lib/csat/__tests__/map-return-item-carry.test.ts
//
// 같은 유형 다음 문항 링크 — 서가 조건 · 지도 복귀 문맥을 잃지 않는다(J01 복귀)
import { describe, expect, it } from 'vitest'

import { itemHrefWithCarry } from '../map-return'

describe('itemHrefWithCarry', () => {
  it('문맥이 없으면 맨 경로', () => {
    expect(itemHrefWithCarry('kice2024-31', '')).toBe('/csat/item/kice2024-31')
  })
  it('서가 조건과 지도 복귀 문맥을 쿼리로 잇는다', () => {
    expect(itemHrefWithCarry('kice2024-31', '&ret=%2Fcsat%2Fbrowse&from=map&task=t1')).toBe('/csat/item/kice2024-31?ret=%2Fcsat%2Fbrowse&from=map&task=t1')
    expect(itemHrefWithCarry('kice2024-31', '&from=map&ws=ws.a')).toBe('/csat/item/kice2024-31?from=map&ws=ws.a')
  })
  it('& 로 시작하지 않는 조각은 붙이지 않는다', () => {
    expect(itemHrefWithCarry('kice2024-31', '//evil')).toBe('/csat/item/kice2024-31')
    expect(itemHrefWithCarry('kice2024-31', '&')).toBe('/csat/item/kice2024-31')
  })
})
