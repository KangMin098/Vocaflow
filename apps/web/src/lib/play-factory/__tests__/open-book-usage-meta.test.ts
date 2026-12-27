// apps/web/src/lib/play-factory/__tests__/open-book-usage-meta.test.ts
import { describe, expect, it } from 'vitest'
import { usageMetaOf } from '../open-book-eval'

describe('usageMetaOf — 쓰임 판정 메타(계약 판 11)', () => {
  const cat = { play_usage: { drafted_at: 'c' } }
  const own = { play_usage: { drafted_at: 'b' } }
  it('카탈로그 행이 있으면 언제나 카탈로그', () => {
    expect(usageMetaOf(cat, { source: 'manual', curation_metadata: own })).toBe(cat)
  })
  it('카탈로그가 없으면 자체 이야기(manual)만 책 행 메타', () => {
    expect(usageMetaOf(null, { source: 'manual', curation_metadata: own })).toBe(own)
    expect(usageMetaOf(null, { source: 'african_storybook', curation_metadata: own })).toBeNull()
    expect(usageMetaOf(undefined, { source: 'manual' })).toBeNull()
  })
})
