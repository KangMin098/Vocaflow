// apps/web/src/lib/wordvault/__tests__/hub-recommendation-read-failure.test.tsx
// 허브 추천(단어장 RPC · 권장 도서) 조회 실패를 「추천 가능한 단어장이 없어요」 · 「모든 권장 도서를 학습 중」 으로 접지 않는다.
// 실패는 failed 로 돌려주고 화면은 실패를 그대로 말한다(자동 재조회 없음). 성공한 빈 결과는 예전 문구 그대로.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}))

import type { SupabaseClient } from '@supabase/supabase-js'

import { NextStepList } from '@/components/wordvault/hub/NextStepList'
import { RecommendedBooks } from '@/components/wordvault/hub/RecommendedBooks'
import { loadHubData } from '../hub-query'

type Res = { data: unknown; error: { message: string } | null }
const ok = (data: unknown): Res => ({ data, error: null })
const bad: Res = { data: null, error: { message: 'boom' } }

/** 진단을 받은 학습자(v_level 3) — 추천 경로가 실제로 돈다. `limitRes` 는 권장 도서 조회(.limit(80))만 바꾼다 */
function stub(opts: { rpc?: Res; limitRes?: Res } = {}): SupabaseClient {
  const base: Record<string, Res> = {
    vocabularies: ok([]),
    user_profiles: ok({ current_v_level: 3, current_track_levels: null, daily_word_goal: null }),
    daily_activity: ok([]),
    texts: ok([]),
    user_word_set_subscriptions: ok([]),
    shared_word_sets: ok([]),
    library_books: ok([]),
    shared_dictionary: ok([]),
  }
  const builder = (res: Res, table: string) => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'gte', 'order', 'in', 'range', 'maybeSingle', 'not', 'neq', 'is']) b[m] = () => b
    let current = res
    b.limit = () => {
      if (table === 'library_books' && opts.limitRes) current = opts.limitRes
      return b
    }
    b.then = (f: (r: Res) => unknown, r?: (e: unknown) => unknown) => Promise.resolve(current).then(f, r)
    return b
  }
  return {
    from: (t: string) => builder(base[t] ?? ok([]), t),
    rpc: () => Promise.resolve(opts.rpc ?? ok([])),
  } as unknown as SupabaseClient
}

describe('loadHubData — 추천 조회 실패는 failed', () => {
  it('recommend_word_sets_for_user 오류 → recommendedSetsStatus failed(empty 아님)', async () => {
    const d = await loadHubData(stub({ rpc: bad }), 'u1')
    expect(d.recommendedSetsStatus).toBe('failed')
    expect(d.recommendedSets).toEqual([])
  })

  it('RPC 성공 · 결과 0 → empty(예전 그대로)', async () => {
    const d = await loadHubData(stub({ rpc: ok([]) }), 'u1')
    expect(d.recommendedSetsStatus).toBe('empty')
  })

  it('권장 도서 조회 오류 → recommendedBooksFailed true · 빈 목록', async () => {
    const d = await loadHubData(stub({ limitRes: bad }), 'u1')
    expect(d.recommendedBooksFailed).toBe(true)
    expect(d.recommendedBooks).toEqual([])
  })

  it('권장 도서 조회 성공 · 0권 → failed false', async () => {
    const d = await loadHubData(stub(), 'u1')
    expect(d.recommendedBooksFailed).toBe(false)
  })
})

describe('화면 — 실패를 「없음」으로 말하지 않는다', () => {
  it('NextStepList failed → 불러오지 못했다고 말하고 「없어요」 를 쓰지 않는다', () => {
    const html = renderToStaticMarkup(<NextStepList sets={[]} status="failed" vLevel={3} />)
    expect(html).toContain('추천 단어장을 지금 불러오지 못했어요')
    expect(html).not.toContain('추천 가능한 단어장이 없어요')
    expect(html).not.toContain('진단 받기')
  })

  it('NextStepList empty → 예전 문구 그대로', () => {
    const html = renderToStaticMarkup(<NextStepList sets={[]} status="empty" vLevel={3} />)
    expect(html).toContain('현재 추천 가능한 단어장이 없어요')
    expect(html).not.toContain('불러오지 못했어요')
  })

  it('RecommendedBooks failed → 불러오지 못했다고 말하고 「모든 권장 도서를 학습 중」 을 쓰지 않는다', () => {
    const html = renderToStaticMarkup(<RecommendedBooks books={[]} vLevel={3} failed />)
    expect(html).toContain('권장 도서를 지금 불러오지 못했어요')
    expect(html).not.toContain('모든 권장 도서를 학습 중이에요')
  })

  it('RecommendedBooks 성공 · 0권 → 예전 문구 그대로', () => {
    const html = renderToStaticMarkup(<RecommendedBooks books={[]} vLevel={3} />)
    expect(html).toContain('모든 권장 도서를 학습 중이에요')
    expect(html).not.toContain('불러오지 못했어요')
  })
})
