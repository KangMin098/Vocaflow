// apps/web/src/lib/wordvault/__tests__/hub-query-read-errors.test.ts
// T-0440 — 허브 보조 조회 실패를 0·빈 목록·「진단 받기」로 보이지 않는다(던져서 기존 오류+다시 불러오기 화면으로).
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { SupabaseClient } from '@supabase/supabase-js'

import { loadHubData } from '../hub-query'

type Res = { data: unknown; error: { message: string } | null }
const ok = (data: unknown): Res => ({ data, error: null })
const bad: Res = { data: null, error: { message: 'boom' } }

function stub(over: Partial<Record<string, Res>> = {}): SupabaseClient {
  const base: Record<string, Res> = {
    vocabularies: ok([{ id: 'v1', word: 'apple', lemma: null, difficulty: null, stability: null, last_review_at: null, next_review_at: null, module_history: [], review_count: 0, text_id: null, shared_set_id: 's1', created_at: '2026-10-01T00:00:00Z' }]),
    user_profiles: ok(null),
    daily_activity: ok([]),
    texts: ok([{ id: 't1', title: 'T', author: null, cefr_level: null, library_book_id: 'b1', user_book_group_id: null, chapter_idx: 0, status: null, progress_percent: 0, last_opened: null }]),
    user_word_set_subscriptions: ok([{ set_id: 's1' }]),
    shared_word_sets: ok([{ id: 's1', title: 'S', category: null, curation_query: null, cefr_level: null, cover_emoji: null }]),
    library_books: ok([{ id: 'b1', title: 'B', author: null }]),
    shared_dictionary: ok([]),
    ...over,
  }
  const builder = (res: Res) => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'gte', 'order', 'in', 'range', 'maybeSingle', 'not', 'limit', 'neq', 'is']) b[m] = () => b
    b.then = (f: (r: Res) => unknown, r?: (e: unknown) => unknown) => Promise.resolve(res).then(f, r)
    return b
  }
  return {
    from: (t: string) => builder(base[t] ?? ok([])),
    rpc: () => Promise.resolve(ok([])),
  } as unknown as SupabaseClient
}

describe('loadHubData read errors (T-0440)', () => {
  for (const t of ['user_profiles', 'daily_activity', 'texts', 'user_word_set_subscriptions', 'shared_word_sets', 'library_books']) {
    it(`rejects when ${t} read errors`, async () => {
      await expect(loadHubData(stub({ [t]: bad }), 'u1')).rejects.toThrow(t)
    })
  }

  it('all reads succeed with empty data → honest zeros, no-diagnostic', async () => {
    const d = await loadHubData(stub({ daily_activity: ok([]), texts: ok([]), user_word_set_subscriptions: ok([]) }), 'u1')
    expect(d.weeklyDone).toBe(0)
    expect(d.flow.days.every((x) => x.words === 0)).toBe(true)
    expect(d.recommendedSetsStatus).toBe('no-diagnostic')
    expect(d.resources.books).toEqual([])
  })

  it('absent profile row (null, no error) → resolves no-diagnostic', async () => {
    const d = await loadHubData(stub({ user_profiles: ok(null) }), 'u1')
    expect(d.currentVLevel).toBeNull()
    expect(d.recommendedSetsStatus).toBe('no-diagnostic')
    expect(d.resources.books[0]?.title).toBe('B')
  })
})
