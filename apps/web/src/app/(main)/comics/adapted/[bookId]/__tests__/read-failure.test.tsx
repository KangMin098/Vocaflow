// apps/web/src/app/(main)/comics/adapted/[bookId]/__tests__/read-failure.test.tsx
// @vitest-environment node
// T-0403 — 만화 상세: 카탈로그 조회 실패는 404(없는 만화)가 아니고, 내 챕터 · 만화 진행 조회 실패는 「미등록 · 0%」가 아니다.
// 실제 page(서버 컴포넌트)를 renderToString 으로 그리고 Supabase 서버 클라이언트 · 카탈로그 · 미리보기 · 포맷 선택(클라이언트)만 대역으로 둔다.
// 실제 Auth · DB · RPC 없음. 조회는 테스트가 결과(성공 · 오류)를 정한다.
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ITEM = { bookId: 'b1', title: 'Treasure Island', author: 'Stevenson', panelsTotal: 40, vLevel: 4, bookChapterCount: 3, readingMinutes: 90, lexicalCoverage: null, isPictureBook: false, hasAudio: false }
const st = vi.hoisted(() => ({
  catalog: { items: [] as unknown[], failed: false },
  user: { id: 'u1' } as { id: string } | null,
  texts: { data: [] as unknown[] | null, error: null as null | { message: string } },
  prog: { data: null as unknown, error: null as null | { message: string } },
  choice: [] as Record<string, unknown>[],
}))

vi.mock('server-only', () => ({}))
// react.cache 는 RSC 런타임에만 있다 — 노드 테스트에서는 그대로 부르는 함수로(메타 · 본문 왕복 합치기 용도라 동작에 영향 없음)
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(f: T) => f }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
vi.mock('next/image', () => ({ default: () => null }))
vi.mock('@/lib/comic/catalog', () => ({
  fetchComicCatalogResult: async () => st.catalog,
  // 기준 코드(fetchComicCatalog)는 실패를 버리고 빈 목록을 받는다 — 실제 래퍼와 같은 동작
  fetchComicCatalog: async () => st.catalog.items,
  fetchComicPreview: async () => [],
}))
vi.mock('@/lib/library/publish-gate', () => ({ applyBookReadGate: (q: unknown) => q }))
vi.mock('@/components/library/LibraryBrowseFrame', () => ({ LibraryBrowseFrame: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/library/ReferenceBookImage', () => ({ ReferenceBookImage: () => null }))
vi.mock('@/components/comic/ComicsTabs', () => ({ ComicsTabs: () => null }))
vi.mock('@/components/comic/ComicFormatChoice', () => ({
  ComicFormatChoice: (p: Record<string, unknown>) => {
    st.choice.push(p)
    return <section data-testid="format-choice" data-enrolled={String(p.enrolled)} data-comic={String(p.comicHref)} data-pick={String((p.prescription as { pick: string }).pick)} />
  },
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const one = (data: unknown, error: unknown = null) => {
      const q: Record<string, unknown> = {}
      for (const k of ['select', 'eq', 'order']) q[k] = () => q
      q.maybeSingle = async () => ({ data, error })
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data, error }).then(ok)
      return q
    }
    return {
      auth: { getUser: async () => ({ data: { user: st.user }, error: null }) },
      from: (t: string) =>
        t === 'library_books'
          ? one({ title: 'Treasure Island', author: 'Stevenson', chapter_count: 3, reading_minutes: 90, lexical_coverage: null, is_picture_book: false, librivox_audio: null })
          : t === 'user_profiles'
            ? one({ current_v_level: 3 })
            : t === 'texts'
              ? one(st.texts.data, st.texts.error)
              : one(st.prog.data, st.prog.error),
    }
  },
}))

import ComicDetailPage from '../page'

const render = async () => renderToString(await ComicDetailPage({ params: { bookId: 'b1' } }))
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])
const UNAVAILABLE = '이 만화를 지금 불러오지 못했어요'
const RESUME_UNKNOWN = '읽던 위치를 지금 확인하지 못했어요'

beforeEach(() => {
  st.catalog = { items: [ITEM], failed: false }
  st.user = { id: 'u1' }
  st.texts = { data: [{ id: 't1', status: 'completed' }, { id: 't2', status: 'in_progress' }], error: null }
  st.prog = { data: { last_index: 20, panels_total: 40, completed_at: null }, error: null }
  st.choice = []
})

describe('만화 상세 — 조회 실패를 없음 · 미등록으로 말하지 않는다', () => {
  it('(a) 카탈로그 조회 실패 → 404 가 아니라 중립 안내(role=alert) · 같은 주소 다시 열기 · 만화 목록', async () => {
    st.catalog = { items: [], failed: true }
    const html = await render()
    expect(html).toMatch(/role="alert"[^>]*>[^<]*이 만화를 지금 불러오지 못했어요/)
    expect(html).toContain('없어진 게 아니에요')
    expect(hrefs(html)).toEqual(expect.arrayContaining(['/comics/adapted/b1', '/comics/adapted']))
    const reopen = [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]).find((a) => a.includes('href="/comics/adapted/b1"'))!
    expect(reopen).toContain('min-h-[44px]')
    expect(reopen).toContain('focus-visible:')
    expect(st.choice).toHaveLength(0)
  })
  it('(b) 카탈로그 성공인데 이 만화가 없음 → 기존처럼 404', async () => {
    st.catalog = { items: [{ ...ITEM, bookId: 'other' }], failed: false }
    await expect(render()).rejects.toThrow('NEXT_NOT_FOUND')
  })
  it('(c) 정상 → 기존 상세 · 등록 · 이어 읽을 챕터 · 진행률 그대로', async () => {
    const html = await render()
    expect(html).toContain('Treasure Island')
    expect(html).not.toContain(UNAVAILABLE)
    expect(html).not.toContain(RESUME_UNKNOWN)
    expect(st.choice[0]).toMatchObject({ enrolled: true, comicHref: '/text/t2/comic' })
    expect(html.replaceAll('<!-- -->', '')).toContain('50% 봄')
  })
  it('(d1) 내 챕터(texts) 조회 오류 → 미등록 시작 · 등록 흐름을 보이지 않고 위치 미확인 한 줄 + 다시 열기', async () => {
    st.texts = { data: null, error: { message: 'statement timeout' } }
    const html = await render()
    expect(st.choice).toHaveLength(0)
    expect(html).toContain(RESUME_UNKNOWN)
    expect(hrefs(html)).toContain('/comics/adapted/b1')
    expect(html).toContain('Treasure Island')
  })
  it('(d2) 만화 진행(comic_read_progress) 조회 오류 → 0% 를 사실처럼 쓰지 않음(진행 처방 · 표지 없음) + 위치 미확인', async () => {
    st.prog = { data: null, error: { message: 'permission' } }
    const html = await render()
    expect(st.choice).toHaveLength(0)
    expect(html).toContain(RESUME_UNKNOWN)
    expect(html).not.toMatch(/\d+% 봄/)
  })
  it('비로그인 → 기존 포맷 선택(로그인하고 시작) 그대로 · 위치 미확인 아님', async () => {
    st.user = null
    const html = await render()
    expect(html).not.toContain(RESUME_UNKNOWN)
    expect(st.choice[0]).toMatchObject({ enrolled: false, isLoggedIn: false })
  })
  it('등록 안 한 학습자(성공한 0행) → 기존 시작 흐름 그대로', async () => {
    st.texts = { data: [], error: null }
    st.prog = { data: null, error: null }
    const html = await render()
    expect(html).not.toContain(RESUME_UNKNOWN)
    expect(st.choice[0]).toMatchObject({ enrolled: false, isLoggedIn: true })
  })
})
