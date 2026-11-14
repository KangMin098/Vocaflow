// apps/web/src/lib/csat/diagnosis/__tests__/item-link.test.ts
import { describe, expect, it } from 'vitest'

import { toItemSlug } from '../../item-slug'
import { itemDxHref } from '../item-link'

describe('시험 기록 → 문항 링크', () => {
  const sid = '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b'
  it('세션 id 를 dx 로 싣는다', () => {
    expect(itemDxHref('2026#34', sid)).toBe(`/csat/item/${toItemSlug('2026#34')}?dx=${sid}`)
  })
  it('세션 id 가 없거나 형식이 아니면 붙이지 않는다', () => {
    expect(itemDxHref('2026#34', null)).toBe(`/csat/item/${toItemSlug('2026#34')}`)
    expect(itemDxHref('2026#34', 'x&phase=transfer')).toBe(`/csat/item/${toItemSlug('2026#34')}`)
  })
})
