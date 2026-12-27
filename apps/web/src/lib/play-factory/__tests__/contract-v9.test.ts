// apps/web/src/lib/play-factory/__tests__/contract-v9.test.ts
import { describe, expect, it } from 'vitest'
import { readNarrationSets, BUNDLE_HASH_EXCLUDED_KEYS, type PlayBookBundleElements } from '../book-bundle'
import { bundleSha256 } from '../book-bundle-hash'

describe('계약 판 9 — narration_sets', () => {
  it('해시에서 뺀다 — 칸을 더해도 승인 꾸러미의 검수 해시가 그대로', () => {
    const e = { schema: 'vocaflow/play-book-bundle@1', level: 2 } as unknown as PlayBookBundleElements
    expect(BUNDLE_HASH_EXCLUDED_KEYS).toContain('narration_sets')
    expect(bundleSha256({ ...e, narration_sets: ['clear'] } as PlayBookBundleElements)).toBe(bundleSha256(e))
  })
  it('또렷한 벌이 없으면 빈 배열 — 이야기 벌만으로는 열리지 않는다', () => {
    expect(readNarrationSets({ narration_sets: ['clear'] })).toEqual(['clear'])
    expect(readNarrationSets({ narration_sets: ['story', 'clear'] })).toEqual(['clear', 'story'])
    expect(readNarrationSets({ narration_sets: ['story'] })).toEqual([])
    expect(readNarrationSets({})).toEqual([])
  })
})
