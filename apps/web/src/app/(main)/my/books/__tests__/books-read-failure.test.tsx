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
