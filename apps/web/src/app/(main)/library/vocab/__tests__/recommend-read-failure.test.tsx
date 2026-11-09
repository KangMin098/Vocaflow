// apps/web/src/app/(main)/library/vocab/__tests__/recommend-read-failure.test.tsx
// 공용 단어장(/library/vocab 서버 page) — 프로필 · 추천 RPC 조회 **실패**를 「미진단 · 추천 없음」으로 접지 않고 recommendedFailed 로 그리드에 넘긴다.
// 그리드는 그 값으로 진단 유도 대신 「추천을 불러오지 못했어요」를 그린다(wordvault 허브 NextStepList 와 같은 규칙). 대역: Supabase 서버 클라이언트 · 조회 함수 · 틀.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  profile: { data: { current_v_level: 3, diagnostic_completed_at: '2026-10-01T00:00:00Z' } as unknown, error: null as { message: string } | null },
  rpc: { data: [] as unknown, error: null as { message: string } | null },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => '/library/vocab',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => st.profile }
      return q
    },
    rpc: async () => st.rpc,
  }),
}))
vi.mock('@/lib/library/vocab/queries', () => ({
  fetchPublishedSets: async () => [set],
  fetchUserSubscriptions: async () => new Set<string>(),
}))
vi.mock('@/lib/library/vocab/rung', () => ({ measureLadderFill: () => [], rungForSet: () => ({ rung: null }) }))
vi.mock('@/components/library/LibraryBrowseFrame', () => ({
  LibraryBrowseFrame: ({ children }: { children: unknown }) => createElement('div', null, children as never),
}))
vi.mock('@/components/library/vocab/VocabSeriesHeader', () => ({ VocabSeriesHeader: () => null }))
vi.mock('@/components/library/vocab/VocabSetCarousel', () => ({ VocabSetCarousel: () => createElement('div', { 'data-testid': 'carousel' }) }))
vi.mock('@/components/library/vocab/VocabSetPreviewModal', () => ({ VocabSetPreviewModal: () => null }))
vi.mock('@/components/library/vocab/SubscribeSuccessToast', () => ({ SubscribeSuccessToast: () => null }))

import LibraryVocabPage from '../page'
import { VocabSetGrid } from '@/components/library/vocab/VocabSetGrid'

const set = {
  id: '11111111-1111-4111-8111-111111111111', title: '항해 단어', description: null, category: 'themed', categoryNode: null, additionalCategoryIds: [],
  cefrLevel: 'B1', coverEmoji: null, sortOrder: 0, wordCount: 40, subscriberCount: 3, createdAt: '2026-10-01T00:00:00Z',
  kind: null, coverImageUrl: null, coverImageMeta: null, brandFingerprint: null, ladderStep: null, brandFamily: null,
  brandLockup: null, slug: null, imprintCode: null, qa: null, level: null,
} as never

beforeEach(() => {
  st.profile = { data: { current_v_level: 3, diagnostic_completed_at: '2026-10-01T00:00:00Z' }, error: null }
  st.rpc = { data: [], error: null }
})

async function page(): Promise<string> {
  return renderToStaticMarkup(await LibraryVocabPage())
}

describe('/library/vocab — 추천 조회 실패 ≠ 추천 없음', () => {
  it('추천 RPC 오류 → 「불러오지 못했어요」 · 진단 유도 없음', async () => {
    st.rpc = { data: null, error: { message: 'boom' } }
    const html = await page()
    expect(html).toContain('data-testid="vocab-recommend-unavailable"')
    expect(html).toContain('추천을 지금 불러오지 못했어요')
    expect(html).not.toContain('1분 진단하면')
  })

  it('프로필 조회 오류 → 「불러오지 못했어요」(미진단으로 접지 않는다) · RPC 는 부르지 않는다', async () => {
    st.profile = { data: null, error: { message: 'boom' } }
    const html = await page()
    expect(html).toContain('data-testid="vocab-recommend-unavailable"')
    expect(html).not.toContain('1분 진단하면')
  })

  it('조회 성공 · 추천 0 → 예전 그대로(실패 문구 없음)', async () => {
    const html = await page()
    expect(html).not.toContain('vocab-recommend-unavailable')
  })

  it('조회 성공 · 미진단 → 진단 유도 그대로', async () => {
    st.profile = { data: { current_v_level: 0, diagnostic_completed_at: null }, error: null }
    const html = await page()
    expect(html).toContain('1분 진단하면')
    expect(html).not.toContain('vocab-recommend-unavailable')
  })

  it('그리드 단독 — recommendedFailed 면 실패 문구, 아니면 미진단 유도', () => {
    const failed = renderToStaticMarkup(createElement(VocabSetGrid, { sets: [set], subscribedIds: [], isLoggedIn: true, userVLevel: 0, recommended: [], recommendedFailed: true }))
    expect(failed).toContain('vocab-recommend-unavailable')
    const ok = renderToStaticMarkup(createElement(VocabSetGrid, { sets: [set], subscribedIds: [], isLoggedIn: true, userVLevel: 0, recommended: [] }))
    expect(ok).toContain('1분 진단하면')
  })
})
