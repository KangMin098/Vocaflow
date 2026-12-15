// apps/web/src/lib/play-factory/__tests__/guide-gate-story-words.test.ts
// 운영 관문 호출부(guideGateFor — 검수 대기·승인·관문 상태)가 loadStoryWords 의 굴절 원형 storyWords 를 넘기는지(fx5 회귀).
// 사람 조건은 그대로 — 관문은 여전히 사람 확정·사람 검수로 막힌다.
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('no admin client in test') } }))
import type { SupabaseClient } from '@supabase/supabase-js'
import { guideGateFor } from '../book-shelf-server'
import type { PlayBookBundleElements } from '../book-bundle'

const BOOK = '97ed006c-0000-4000-8000-000000000000'
function fakeClient(core: string[]) {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ single: async () => { expect(table).toBe('library_books'); return { data: { license: 'CC BY 4.0', age_band: 'kids', illustrations: [{ alt: 'Ammachi has coconuts.' }, { alt: 'She has a coconut.' }] }, error: null } } }),
        in: async (_c: string, words: string[]) => { expect(table).toBe('dictionary_kid_core'); return { data: words.filter((w) => core.includes(w)).map((word) => ({ word })), error: null } },
      }),
    }),
  } as unknown as SupabaseClient
}
const elements = { guide: { version: 1, grade: 'A', island: 1, moments: { open: { en: 'How many coconuts?' }, point: { en: 'One coconut.' } }, reviews: [] } } as unknown as PlayBookBundleElements
const check = { passed: true, issues: [] }

describe('guideGateFor storyWords', () => {
  it('a gated base word (coconut) lets inflected guide English pass the production gate', async () => {
    const gate = await guideGateFor(BOOK, elements, 2, fakeClient(['coconut']), check)
    expect(gate.reasons.filter((r) => r.startsWith('story_word_ungated'))).toEqual([])
    expect(gate.ok).toBe(false) // 사람 검수·확정 등 다른 조건은 그대로 막는다
  })
  it('without the gate entry it stays blocked', async () => {
    const gate = await guideGateFor(BOOK, elements, 2, fakeClient([]), check)
    expect(gate.reasons.some((r) => r.startsWith('story_word_ungated'))).toBe(true)
  })
})
