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
      // 어떤 체인 메서드든 자기 자신을 돌려주고, await 하면 그 표의 결과(없으면 빈 성공) — 계획 snapshot 조회도 이 대역을 지난다
      const chain: Record<string | symbol, unknown> = new Proxy({} as Record<string | symbol, unknown>, {
        get(_t, k) {
          if (k === 'then') return (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(st.res[t] ?? { data: [], error: null }).then(ok, bad)
          return () => chain
        },
      })
      return chain
    },
  }),
}))
const q = vi.hoisted(() => ({ books: vi.fn(), curated: vi.fn(), chapter: vi.fn() }))
vi.mock('@/lib/learner/plan-material-queries', () => ({ fetchPlanBooks: q.books, fetchPlanCuratedSets: q.curated, fetchPlanChapterSets: q.chapter }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => '/plan', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/components/ui/ios', () => ({ Screen: ({ children }: { children: unknown }) => children }))
// 브라우저 신원 경계 — 서버가 읽은 viewer 와 같은 사람으로 확인된 상태(계획 화면이 그려진다)
vi.mock('@/components/library/story/use-story-auth-guard', async () => {
  const actual = await vi.importActual<typeof import('@/components/library/story/use-story-auth-guard')>('@/components/library/story/use-story-auth-guard')
  return {
    ...actual,
    useStoryAuthGuard: (owner: string | null) => {
      const guard = new actual.StoryAuthGuard(owner)
      if (owner) guard.observe({ event: 'KNOWN', userId: owner })
      return { guard, status: owner ? guard.status : 'same' }
    },
  }
})

import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { fetchAvailableMaterials } from '../plan-actions'
import PlanPage from '@/app/(main)/plan/page'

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

// 실제 사슬 — 실제 fetchAvailableMaterials(texts · library_articles 읽기 오류) → 실제 /plan 페이지(allSettled) → 실제 PlanClient.
//   학습자가 보는 것: 「자료 목록을 불러오지 못했어요」 + 「자료 다시 불러오기」(44px · 초점 링), 「표시할 자료가 없어요」 아님.
//   (다시 불러오기를 누른 뒤의 재조회는 PlanClient 기존 경로 — plan-read-state.test.tsx 가 소유한다.)
describe('(e) 합성 — 읽기 오류 → 실제 페이지 → 실제 PlanClient 실패 안내 · 다시 불러오기', () => {
  const render = async () => renderToStaticMarkup((await PlanPage()) as ReactElement)
  it.each(['library_articles', 'texts'] as const)('%s 오류 → 실패 안내 + 다시 불러오기, 빈 자료 문구 없음', async (table) => {
    st.res[table] = { data: null, error: { message: 'timeout' } }
    const html = await render()
    expect(html).toContain('data-testid="plan-materials-failed"')
    expect(html).toContain('자료 목록을 불러오지 못했어요')
    const retry = html.match(/<button[^>]*data-testid="plan-materials-retry"[^>]*>/)?.[0] ?? ''
    expect(retry).toContain('min-h-11')
    expect(retry).toContain('focus-visible:ring-2')
    expect(html).not.toContain('표시할 자료가 없어요')
  })
  it('회귀: 모두 성공 → 실패 안내 없음', async () => {
    const html = await render()
    expect(html).not.toContain('data-testid="plan-materials-failed"')
  })
  it('대조: 읽기 성공 · 자료 0개 → 기존 빈 문구 그대로(실패 안내 없음)', async () => {
    q.books.mockResolvedValue([])
    q.curated.mockResolvedValue([])
    q.chapter.mockResolvedValue([])
    st.res.texts = { data: [], error: null }
    st.res.library_articles = { data: [], error: null }
    const html = await render()
    expect(html).not.toContain('data-testid="plan-materials-failed"')
    expect(html).toContain('표시할 자료가 없어요.')
  })
})
