// apps/web/src/lib/learner/__tests__/plan-materials-read-failure.test.ts
// T-0478 — 학습 계획 자료 선택기: 내 스크립트(texts) · 글(library_articles) 읽기 오류를 빈 목록으로 접지 않는다.
//   (a) library_articles 오류 → 거부 (b) texts 오류 → 거부(챕터 단어장 조회도 하지 않는다)
//   (c) 회귀: 모두 성공 → viewerId 와 네 목록 · 도서/단어장(pagedSelect) 던짐은 그대로 거부
//   (d) 회귀: 로그인 없음 → 빈 결과 · viewerId null
// 거부되면 호출부(서버 페이지 allSettled · PlanClient 재조회 .catch)가 기존 「자료 목록을 불러오지 못했어요 · 자료 다시 불러오기」를 띄운다.
// Supabase 대역 — 표별 결과 지정 · 호출 표 기록. 실제 DB 없음.
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Res = { data: unknown; error: unknown }
const st = vi.hoisted(() => ({
  user: 'user-a' as string | null,
  res: {} as Record<string, Res>,
  calls: [] as string[],
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: st.user ? { id: st.user } : null }, error: null }) },
    from: (t: string) => {
      st.calls.push(t)
      const chain: Record<string, unknown> = {}
      for (const k of ['select', 'eq', 'in', 'not', 'order', 'limit', 'range']) chain[k] = () => chain
      chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(st.res[t] ?? { data: [], error: null }).then(ok, bad)
      return chain
    },
  }),
}))
const q = vi.hoisted(() => ({ books: vi.fn(), curated: vi.fn(), chapter: vi.fn() }))
vi.mock('@/lib/learner/plan-material-queries', () => ({ fetchPlanBooks: q.books, fetchPlanCuratedSets: q.curated, fetchPlanChapterSets: q.chapter }))

import { fetchAvailableMaterials } from '../plan-actions'

const TEXT = { id: 't1', title: 'My Script', author: null, text_v_level: 3, source: 'paste', library_book_id: 'b1', chapter_idx: 1 }
const ARTICLE = { id: 'a1', title: 'Harbor News', author: null, source: 'feed', article_v_level: 4, word_count: 300, feed_label: null }

beforeEach(() => {
  st.user = 'user-a'
  st.calls = []
  st.res = {
    texts: { data: [TEXT], error: null },
    library_articles: { data: [ARTICLE], error: null },
    library_books: { data: [{ id: 'b1', title: 'Book One' }], error: null },
  }
  q.books.mockReset().mockResolvedValue([{ id: 'b1', title: 'Book One', author: null, book_v_level: 3, cover_image_url: null, chapter_count: 4 }])
  q.curated.mockReset().mockResolvedValue([])
  q.chapter.mockReset().mockResolvedValue([])
})

describe('읽기 오류는 「자료 없음」이 아니다', () => {
  it('(a) library_articles 오류 → 거부(빈 글 목록으로 성공하지 않는다)', async () => {
    st.res.library_articles = { data: null, error: { message: 'timeout' } }
    await expect(fetchAvailableMaterials()).rejects.toThrow()
  })
  it('(b) texts 오류 → 거부 · 챕터 단어장 조회 0', async () => {
    st.res.texts = { data: null, error: { message: 'rls' } }
    await expect(fetchAvailableMaterials()).rejects.toThrow()
    expect(q.chapter).not.toHaveBeenCalled()
  })
})

describe('회귀', () => {
  it('(c) 모두 성공 → viewerId · 네 목록, 등록 도서 id 로 챕터 단어장을 찾는다', async () => {
    const m = await fetchAvailableMaterials()
    expect(m.viewerId).toBe('user-a')
    expect(m.books.map((b) => b.id)).toEqual(['b1'])
    expect(m.articles.map((a) => a.id)).toEqual(['a1'])
    expect(m.scripts.map((s) => s.id)).toEqual(['t1'])
    expect(m.wordSets).toEqual([])
    expect(q.chapter).toHaveBeenCalledWith(expect.anything(), ['b1'])
  })
  it('(c) 도서 · 단어장(pagedSelect) 던짐은 그대로 거부', async () => {
    q.books.mockRejectedValue(new Error('books failed'))
    await expect(fetchAvailableMaterials()).rejects.toThrow('books failed')
  })
  it('(c) 빈 결과(오류 없음)는 정상 빈 목록', async () => {
    st.res.library_articles = { data: [], error: null }
    st.res.texts = { data: [], error: null }
    const m = await fetchAvailableMaterials()
    expect(m.articles).toEqual([])
    expect(m.scripts).toEqual([])
    expect(m.viewerId).toBe('user-a')
  })
  it('(d) 로그인 없음 → 빈 결과 · viewerId null · 표 조회 0', async () => {
    st.user = null
    const m = await fetchAvailableMaterials()
    expect(m).toEqual({ viewerId: null, books: [], articles: [], wordSets: [], scripts: [] })
    expect(st.calls).toEqual([])
  })
})
