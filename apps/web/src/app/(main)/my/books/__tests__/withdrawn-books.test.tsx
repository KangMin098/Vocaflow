// apps/web/src/app/(main)/my/books/__tests__/withdrawn-books.test.tsx
// @vitest-environment node
// WP-A — 원본이 회수된(RLS 가 숨긴) 책을 내 책장에서 말없이 빼지 않는다: 「회수됨」 글자 · 내 진도 · 같은 수준 추천 · 다음 행동.
// 조회 오류는 여전히 읽기 실패(회수 아님). [id] 화면은 404 리다이렉트 대신 회수 안내를 그린다. 실제 DB 요청 0.
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  redirect: (to: string) => { throw new Error(`REDIRECT ${to}`) },
}))
type Res = { data: unknown; error: unknown }
let tables: Record<string, Res> = {}
function chain(r: Res) {
  const c: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'not', 'order', 'limit']) c[m] = () => c
  c.maybeSingle = () => Promise.resolve(r)
  c.then = (f: (x: Res) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(r).then(f, rej)
  return c
}
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from: (t: string) => chain(tables[t] ?? { data: [], error: null }),
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
  }),
}))

import MyBooksPage from '../page'
import MyBookResumePage from '../[bookId]/page'

async function renderList(): Promise<string> {
  const main = MyBooksPage() as ReactElement
  const suspense = main.props.children as ReactElement
  const list = suspense.props.children as ReactElement<Record<string, never>>
  return renderToString(await (list.type as () => Promise<ReactElement>)())
}

const live = {
  library_book_id: 'b1', status: 'in_progress', chapter_idx: 1, updated_at: '2026-11-01T00:00:00Z', title: 'Live — Chapter 1', cefr_level: 'B1',
  library_books: { id: 'b1', title: 'Live Book', author: 'A', cefr_level: 'B1', cefr_band: 'B1', book_v_level: 4, chapter_count: 3, word_count: 100 },
}
const gone = (idx: number, status: string) => ({
  library_book_id: 'bx', status, chapter_idx: idx, updated_at: '2026-11-02T00:00:00Z', title: `Twenty Years After — Chapter ${idx}`, cefr_level: 'B2', library_books: null,
})
const similar = { data: [{ id: 'p1', title: 'Published Pick', author: 'W', cefr_band: 'B2' }], error: null }

describe('내 책장 — 회수된 책', () => {
  it('회수된 책을 「회수됨」 그룹으로 보이고 내 진도와 추천을 준다', async () => {
    tables = { texts: { data: [live, gone(1, 'completed'), gone(2, 'in_progress'), gone(3, 'not_started')], error: null }, library_books: similar }
    const html = await renderList()
    expect(html).toContain('Live Book')
    expect(html).toContain('data-withdrawn-section')
    expect(html).toContain('회수된 책 <!-- -->1<!-- -->권')
    expect(html).toContain('Twenty Years After')
    expect(html).toContain('회수됨')
    expect(html).toMatch(/완료 <!-- -->1<!-- -->장/)
    expect(html).toContain('href="/my/books/bx"')
    expect(html).toContain('Published Pick')
    expect(html).toContain('href="/library/books/p1"')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('break-keep')
  })
  it('회수된 책만 있어도 빈 책장으로 말하지 않는다 · 추천 실패는 따로 알린다', async () => {
    tables = { texts: { data: [gone(1, 'completed')], error: null }, library_books: { data: null, error: { message: 'x' } } }
    const html = await renderList()
    expect(html).not.toContain('아직 추가한 책이 없습니다')
    expect(html).toContain('data-withdrawn-section')
    expect(html).toContain('data-similar-state="error"')
  })
  it('조회 오류는 회수가 아니다 — 읽기 실패', async () => {
    tables = { texts: { data: null, error: { message: 'timeout' } } }
    const html = await renderList()
    expect(html).toContain('role="alert"')
    expect(html).not.toContain('data-withdrawn-section')
  })
})

describe('/my/books/[id] — 회수된 책', () => {
  it('404 미리보기로 보내지 않고 회수 안내 · 내 기록 · 다음 행동을 그린다', async () => {
    tables = { library_books: { data: null, error: null }, texts: { data: [gone(1, 'completed'), gone(2, 'in_progress')], error: null } }
    const el = await MyBookResumePage({ params: { bookId: 'bx' } })
    const html = renderToString(el as ReactElement)
    expect(html).toContain('data-withdrawn-notice')
    expect(html).toContain('<h1')
    expect(html).toContain('Twenty Years After')
    expect(html).toContain('회수됨')
    expect(html).toContain('href="/wordvault"')
    expect(html).toContain('href="/my/books"')
  })
  it('원본 조회 오류면 기존 흐름(미리보기)으로 — 회수로 단정하지 않는다', async () => {
    tables = { library_books: { data: null, error: { message: 'x' } }, texts: { data: [], error: null } }
    await expect(MyBookResumePage({ params: { bookId: 'bx' } })).rejects.toThrow('REDIRECT /library/books/bx')
  })
})
