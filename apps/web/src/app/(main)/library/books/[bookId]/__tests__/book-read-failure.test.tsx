// apps/web/src/app/(main)/library/books/[bookId]/__tests__/book-read-failure.test.tsx
// 도서 상세 — library_books 읽기 실패(오류 · 거부 throw)는 「없는 책」(404)이 아니다.
//   읽기 실패 화면(role=alert · 같은 주소 다시 열기 · 도서 목록)을 그리고, 학습 기록 조회 · redirect 로 넘어가지 않는다.
//   행 없음(미발행 · 없는 id)은 그대로 404. 자동 재시도 없음.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Out = { data: unknown; error: unknown } | 'throw'
const h = vi.hoisted(() => ({
  book: { data: null, error: null } as unknown,
  textReads: 0,
  redirects: [] as string[],
  notFounds: 0,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {}, prefetch() {} }),
  usePathname: () => '/library/books/b1',
  useSearchParams: () => new URLSearchParams(''),
  redirect: (to: string) => {
    h.redirects.push(to)
    throw new Error('NEXT_REDIRECT')
  },
  notFound: () => {
    h.notFounds++
    throw new Error('NEXT_NOT_FOUND')
  },
}))

const BOOK = {
  id: 'b1', title: '시험 도서', author: '저자', cefr_level: 'B1', cefr_band: 'B', book_v_level: 5, v_level_centroid_precise: null, cefrj_level: null, cefrj_confidence: null,
  flesch_kincaid_grade: null, flesch_reading_ease: null, word_count: 1000, chapter_count: 6, reading_minutes: 30, vrl_components: null,
}
const settle = (o: Out) => (o === 'throw' ? Promise.reject(new Error('fetch failed')) : Promise.resolve(o))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const q = (table: string) => {
      const c = {
        select: () => c,
        eq: () => c,
        order: () => {
          if (table === 'texts') h.textReads++
          return Promise.resolve({ data: [], error: null })
        },
        maybeSingle: () => (table === 'library_books' ? settle(h.book as Out) : Promise.resolve({ data: null, error: null })),
      }
      return c
    }
    return { from: q, auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }
  },
}))
vi.mock('@/lib/library/reader-queries', () => ({
  listChapters: async () => [],
  getChapterContent: async () => null,
}))
vi.mock('@/lib/library/books/queries', () => ({ fetchBookChapterSets: async () => [], fetchBookComposerSets: async () => [] }))
vi.mock('@/lib/library/vocab/queries', () => ({ fetchUserSubscriptions: async () => new Set<string>() }))
vi.mock('@/components/library/reader/BookContentReader', () => ({
  BookContentReader: ({ footerSlot }: { footerSlot?: React.ReactNode }) => <div data-reader="stub">{footerSlot}</div>,
}))
vi.mock('@/components/library/books/BookSupportVocabPanel', () => ({ BookSupportVocabPanel: () => null }))

import LibraryBookPreviewPage from '../page'

async function render() {
  const el = await LibraryBookPreviewPage({ params: { bookId: 'b1' }, searchParams: {} } as Parameters<typeof LibraryBookPreviewPage>[0])
  return renderToStaticMarkup(el)
}

beforeEach(() => {
  h.textReads = 0
  h.redirects = []
  h.notFounds = 0
})

const ERR = { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } }

describe('도서 상세 — 도서 읽기 실패는 없는 책이 아니다', () => {
  it.each([
    ['조회 오류', ERR as Out],
    ['조회 거부(throw)', 'throw' as Out],
  ])('%s → 404 · redirect 없이 읽기 실패 화면 + 같은 주소 다시 열기', async (_n, out) => {
    h.book = out
    const html = await render()
    expect(h.notFounds).toBe(0)
    expect(h.redirects).toEqual([])
    expect(h.textReads).toBe(0) // 책을 모르는데 학습 기록을 묻지 않는다
    expect(html).toMatch(/<[a-z0-9]+ role="alert"/)
    expect(html).toContain('이 책을 지금 불러오지 못했어요')
    expect(html).not.toContain('내 학습에 추가')
    const reopen = /<a[^>]*data-testid="book-read-reopen"[^>]*>/.exec(html)?.[0] ?? ''
    expect(reopen).toContain('href="/library/books/b1"')
    expect(reopen).toContain('min-h-[44px]')
    expect(reopen).toContain('focus-visible:ring-2')
    expect(html).toContain('href="/library/books"')
  })

  it('행 없음(미발행 · 없는 id)은 그대로 404', async () => {
    h.book = { data: null, error: null }
    await expect(render()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(h.notFounds).toBe(1)
    expect(h.textReads).toBe(0)
  })

  it('정상 조회는 기존대로 미리보기를 그린다', async () => {
    h.book = { data: BOOK, error: null }
    const html = await render()
    expect(h.notFounds).toBe(0)
    expect(html).toContain('시험 도서')
    expect(html).toContain('내 학습에 추가')
    expect(html).not.toContain('이 책을 지금 불러오지 못했어요')
  })
})
