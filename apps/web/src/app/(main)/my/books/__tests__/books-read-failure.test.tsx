// apps/web/src/app/(main)/my/books/__tests__/books-read-failure.test.tsx
// @vitest-environment node
// T-0431 — 내 책장 조회 실패는 빈 책장이 아니다: 경고 역할 · h1 · 명시적 다시 불러오기(router.refresh 1회/클릭). 확인된 빈 책장·책 카드는 그대로.
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }) }))
vi.mock('next/image', () => ({ default: (p: { src: string; alt: string; className?: string }) => <img src={p.src} alt={p.alt} className={p.className} /> }))
let result: { data: unknown; error: unknown } = { data: [], error: null }
const chain = { select: () => chain, not: () => chain, order: () => Promise.resolve(result) }
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from: () => chain }) }))

import MyBooksPage from '../page'

/** 페이지 → Suspense → <BookList/> 의 서버 비동기 컴포넌트를 직접 풀어 렌더한다(실제 페이지 구성 그대로) */
async function renderList(r: typeof result): Promise<string> {
  result = r
  const main = MyBooksPage() as ReactElement
  const suspense = main.props.children as ReactElement
  const list = suspense.props.children as ReactElement<Record<string, never>>
  const out = await (list.type as () => Promise<ReactElement>)()
  return renderToString(out)
}

const book = {
  library_book_id: 'b1', status: 'in_progress', chapter_idx: 2, updated_at: '2026-11-01T00:00:00Z',
  library_books: { id: 'b1', title: 'Synthetic Book', author: 'A. Writer', cefr_level: 'B1', cefr_band: 'B1', book_v_level: 4, chapter_count: 5, word_count: 1000 },
}

beforeEach(() => refresh.mockClear())

describe('BookVault read failure', () => {
  for (const [name, r] of [['(a) query error', { data: null, error: { message: 'timeout' } }], ['(b) null data without error', { data: null, error: null }]] as const) {
    it(`${name}: alert + h1 + explicit retry, not the empty-shelf discover-only state`, async () => {
      const html = await renderList(r)
      expect(html).toContain('role="alert"')
      expect(html).not.toContain('role="status"')
      expect(html).not.toContain('spot-empty-shelf')
      expect(html).toContain('spot-error')
      expect(html).toMatch(/<h1[^>]*>\s*내 책장\s*<\/h1>/)
      expect(html).toContain('내 책장을 불러오지 못했어요')
      expect(html).toContain('추가한 책과 진도 기록은 그대로예요')
      expect(html).toMatch(/<button type="button"[^>]*min-h-\[44px\][^>]*focus-visible[^>]*>다시 불러오기<\/button>/)
      expect(html).toContain('href="/library/books"')
      expect(html).toContain('Library 둘러보기')
      expect(html).not.toContain('Library에서 책 발견')
      // 모르는 수를 0 으로 보이지 않는다
      expect(html).not.toContain('총 권수')
      expect(html).not.toContain('아직 추가한 책이 없습니다')
      expect(refresh).not.toHaveBeenCalled()
    })
  }

  it('(c) confirmed empty array is unchanged: empty shelf, status, Library CTA, Hero with 0', async () => {
    const html = await renderList({ data: [], error: null })
    expect(html).toContain('spot-empty-shelf')
    expect(html).toContain('role="status"')
    expect(html).toContain('아직 추가한 책이 없습니다')
    expect(html).toContain('Library에서 책 발견 →')
    expect(html).toContain('총 권수')
    expect(html).toMatch(/<h1[^>]*>\s*내 책장\s*<\/h1>/)
    expect(html).not.toContain('role="alert"')
    expect(html).not.toContain('다시 불러오기')
  })

  it('(d) one book renders its card as before', async () => {
    const html = await renderList({ data: [book], error: null })
    expect(html).toContain('href="/my/books/b1"')
    expect(html).toContain('Synthetic Book')
    expect(html).toContain('Chapter <!-- -->2')
    expect(html).toContain('총 권수')
    expect(html).not.toContain('role="alert"')
  })

  it('(e) retry is a button that calls router.refresh exactly once per click (no auto retry)', async () => {
    const { BooksReadFailure } = await import('../BooksReadRetry')
    const el = BooksReadFailure() as ReactElement<{ primary: { onClick: () => void; href?: string }; role: string }>
    expect(el.props.role).toBe('alert')
    expect(el.props.primary.href).toBeUndefined()
    expect(refresh).toHaveBeenCalledTimes(0)
    el.props.primary.onClick()
    expect(refresh).toHaveBeenCalledTimes(1)
    el.props.primary.onClick()
    expect(refresh).toHaveBeenCalledTimes(2)
  })
})

describe('BookVault extracted reading hint', () => {
  const row = (chapter_idx: number, status: string) => ({ ...book, chapter_idx, status, library_books: { ...book.library_books, chapter_count: 3 } })

  it.each([true, false])('the extracted reading chapter is the next hint, with a later untouched chapter: %s', async (hasLaterChapter) => {
    const rows = [row(1, 'completed'), row(2, 'extracted'), ...(hasLaterChapter ? [row(3, 'not_started')] : [])]
    const html = await renderList({ data: rows, error: null })
    expect(html).toContain('href="/my/books/b1"')
    expect(html).toContain('Chapter <!-- -->2')
    expect(html).not.toContain('Chapter <!-- -->3')
    expect(html).toContain('title="Chapter 2 · Reading"')
    expect(html).not.toContain('title="Chapter 2 · Not Added"')
    expect(html).toContain('aria-label="3장 중 1장 완료"')
    expect(html).not.toContain('완독했어요')
  })

  it.each(['not_started', 'in_progress'])('preserves the existing %s reading hint', async (status) => {
    const html = await renderList({ data: [row(1, 'completed'), row(2, status), row(3, 'not_started')], error: null })
    expect(html).toContain('Chapter <!-- -->2')
    expect(html).toContain('aria-label="3장 중 1장 완료"')
    expect(html).not.toContain('완독했어요')
  })

  it('preserves an actually completed book without inventing a next unfinished chapter', async () => {
    const html = await renderList({ data: [row(1, 'completed'), row(2, 'completed'), row(3, 'completed')], error: null })
    expect(html).toContain('완독했어요')
    expect(html).toContain('aria-label="3장 중 3장 완료"')
    expect(html).not.toContain('다음 <strong')
    expect(html).toContain('href="/my/books/b1"')
  })
})

describe('BookVault conquered chapters count as read', () => {
  const row = (chapter_idx: number, status: string) => ({ ...book, chapter_idx, status, library_books: { ...book.library_books, chapter_count: 3 } })

  it('a conquered chapter is a Done dot and is counted, not "Not Added" / "시작 대기"', async () => {
    const html = await renderList({ data: [row(1, 'conquered'), row(2, 'in_progress'), row(3, 'not_started')], error: null })
    expect(html).toContain('title="Chapter 1 · Done"')
    expect(html).not.toContain('title="Chapter 1 · Not Added"')
    expect(html).toContain('aria-label="3장 중 1장 완료"')
    expect(html).toContain('Chapter <!-- -->2')
    expect(html).not.toContain('시작 대기')
  })

  it('a book whose chapters are all completed or conquered is 완독 and counted in the hero', async () => {
    const html = await renderList({ data: [row(1, 'completed'), row(2, 'conquered'), row(3, 'conquered')], error: null })
    expect(html).toContain('완독했어요')
    expect(html).toContain('aria-label="3장 중 3장 완료"')
    expect(html).not.toContain('시작 대기')
    expect(html).not.toContain('다음 <strong')
    // Hero 「완독」 통계가 1 — 정복한 장을 빼면 0 이 된다
    expect(html).toMatch(/>1<\/dd><dt[^>]*>완독<\/dt>/)
  })
})
