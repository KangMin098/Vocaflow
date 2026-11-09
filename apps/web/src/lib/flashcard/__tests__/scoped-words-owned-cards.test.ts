// apps/web/src/lib/flashcard/__tests__/scoped-words-owned-cards.test.ts
// 세트·스크립트 범위 카드: 본인 vocabularies 에 있는 단어만 FSRS 카드(실제 상태)로 만들고, 평가 키는 그 행의 word 다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ scoped: vi.fn() }))
vi.mock('@/lib/workspace/scoped-words', () => ({ fetchScopedWords: mocks.scoped }))
vi.mock('@/lib/flashcard/dict-extras', () => ({ fetchDictExtras: async () => new Map(), exampleKey: (s: string) => s }))

import { fetchScopedFlashcardWords } from '../scoped-words'

const sw = (id: string, word: string, lemma: string) => ({ id, word, lemma, meaning: 'm', pronunciation: '', pos: 'v', example: `It ${word}.`, inflectedForms: [] })
const vrow = (id: string, word: string) => ({ id, user_id: 'u1', text_id: 't', word, meaning: 'm', example_sentence: null, pronunciation: null, difficulty: 4.5, stability: 12, last_review_at: '2026-10-01T00:00:00Z', next_review_at: '2026-10-13T00:00:00Z', module_history: ['flashcard'], review_count: 3, created_at: '2026-09-01T00:00:00Z' })

function client(rows: unknown[] | null, error: unknown = null) {
  const calls: Array<{ table: string; userId?: string; words?: string[] }> = []
  const c = {
    from(table: string) {
      const call: { table: string; userId?: string; words?: string[] } = { table }
      calls.push(call)
      const chain = {
        select() { return chain },
        eq(_k: string, v: string) { call.userId = v; return chain },
        in(_k: string, v: string[]) { call.words = v; return Promise.resolve({ data: rows, error }) },
      }
      return chain
    },
  } as unknown as SupabaseClient
  return { c, calls }
}

beforeEach(() => {
  mocks.scoped.mockReset()
  mocks.scoped.mockResolvedValue({ words: [sw('s1', 'abated', 'abate'), sw('s2', 'novel', 'novel')], title: 'Set', subtitle: '2개 단어', chapterLabel: '' })
})

describe('fetchScopedFlashcardWords — owned FSRS cards only', () => {
  it('hydrates owned words from the real row and sends ratings under the vocab word', async () => {
    const { c, calls } = client([vrow('v1', 'abate')])
    const res = await fetchScopedFlashcardWords(c, { set: 'set-1', userId: 'u1' })
    expect(calls[0]).toMatchObject({ table: 'vocabularies', userId: 'u1' })
    expect(calls[0].words).toEqual(expect.arrayContaining(['abated', 'abate', 'novel']))
    const [owned, unowned] = res!.words
    expect(owned.text).toBe('abated')
    expect(owned.srsWord).toBe('abate')
    expect(owned.srsV2).toMatchObject({ id: 'v1', difficulty: 4.5, stability: 12 })
    expect(unowned.srsV2).toBeUndefined()
    expect(unowned.srsWord).toBeUndefined()
  })

  it('creates no FSRS card when signed out or the lookup fails', async () => {
    const anon = client([vrow('v1', 'abate')])
    const a = await fetchScopedFlashcardWords(anon.c, { set: 'set-1', userId: null })
    expect(anon.calls).toHaveLength(0)
    expect(a!.words.every((w) => w.srsV2 === undefined)).toBe(true)
    const failed = client(null, { message: 'boom' })
    const f = await fetchScopedFlashcardWords(failed.c, { set: 'set-1', userId: 'u1' })
    expect(f!.words.every((w) => w.srsV2 === undefined)).toBe(true)
  })
})
