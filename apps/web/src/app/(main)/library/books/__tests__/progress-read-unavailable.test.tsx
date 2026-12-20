// apps/web/src/app/(main)/library/books/__tests__/progress-read-unavailable.test.tsx
// T-0423 — 내 진행(texts · comic_read_progress) 조회 실패를 「모든 책 안 읽음」으로 접지 않는다.
//   실제 /library/books page.tsx + 실제 AreaHero. 대역: Supabase 클라이언트(표마다 결과 통제) · pagedSelect ·
//   단어장 수 · 만화 카탈로그 · 화면 밖 구성 요소. BooksExplorer 는 받은 header 와 books 상태만 그리는 대역.
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Mode = 'ok' | 'error' | 'throw'
type ChapterRow = { id: string; library_book_id: string; chapter_idx: number; status: string }
const ctl = vi.hoisted(() => ({ user: 'u1' as string | null, texts: 'ok' as Mode, comic: 'ok' as Mode, reads: [] as string[], chapters: null as ChapterRow[] | null }))
const BOOKS = [
  { id: 'b1', title: 'Book One', chapter_count: 3, word_count: 1000 },
  { id: 'b2', title: 'Book Two', chapter_count: 2, word_count: 800 },
]
const TEXTS = [
  { id: 't1', library_book_id: 'b1', chapter_idx: 1, status: 'completed' },
  { id: 't2', library_book_id: 'b1', chapter_idx: 2, status: 'in_progress' },
]
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: ctl.user ? { id: ctl.user } : null }, error: null }) },
    from(table: string) {
      const res = (): unknown => {
        ctl.reads.push(table)
        const mode = table === 'texts' ? ctl.texts : table === 'comic_read_progress' ? ctl.comic : 'ok'
        if (mode === 'throw') throw new Error(`controlled ${table} rejection`)
        if (mode === 'error') return { data: null, error: { message: `PRIVATE_${table}_ERROR` } }
        if (table === 'texts') return { data: ctl.chapters ?? TEXTS, error: null }
        if (table === 'comic_read_progress') return { data: [{ library_book_id: 'b2', last_index: 5, panels_total: 10, completed_at: null }], error: null }
        return { data: null, error: null }
      }
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'order', 'not', 'is', 'neq', 'limit', 'range']) chain[m] = () => chain
      chain.maybeSingle = async () => res()
      chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => { try { return Promise.resolve(res()).then(ok, bad) } catch (e) { return Promise.reject(e).then(ok, bad) } }
      return chain
    },
  }),
}))
vi.mock('@/lib/supabase/paged-select', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/supabase/paged-select')>(),
  pagedSelect: async () => BOOKS.map((b) => ({ ...b })),
}))
vi.mock('@/lib/library/publish-gate', () => ({ applyBookCatalogGate: (q: unknown) => q }))
vi.mock('@/lib/library/word-set-counts', () => ({ fetchPublishedBookWordSetCounts: async () => new Map() }))
vi.mock('@/lib/comic/catalog', () => ({
  fetchComicCatalog: async () => [{ bookId: 'b2', panelsTotal: 10, title: 'Book Two', coverUrl: null }],
  comicBookIdsOf: () => new Set(['b2']),
}))
vi.mock('@/components/comic/ComicHeroCard', () => ({ ComicHeroCard: () => null }))
vi.mock('@/components/library/browse/BooksExplorer', () => ({
  BooksExplorer: ({ header, books }: { header: ReactNode; books: Array<{ id: string; enrollment_state?: string; progress_pct?: number; cta_href?: string; cta_label?: string }> }) => (
    <div>
      {header}
      <ul data-testid="explorer-books">{books.map((b) => <li key={b.id} data-state={b.enrollment_state} data-pct={b.progress_pct}>{b.id}<a href={b.cta_href}>{b.cta_label}</a></li>)}</ul>
    </div>
  ),
}))

import Page from '../page'

const html = async () => renderToStaticMarkup(await Page({ searchParams: {} } as never))
beforeEach(() => { ctl.user = 'u1'; ctl.texts = 'ok'; ctl.comic = 'ok'; ctl.reads = []; ctl.chapters = null })

describe('/library/books — 진행 조회 실패 (T-0423)', () => {
  for (const [which, mode] of [['texts', 'error'], ['texts', 'throw'], ['comic', 'error'], ['comic', 'throw']] as const) {
    it(`${which} ${mode} → role=status 안내 + /library/books 다시 불러오기(<a>, 44px), 카탈로그 유지, 내 학습 수 없음`, async () => {
      if (which === 'texts') ctl.texts = mode; else ctl.comic = mode
      const h = await html()
      expect(h).toContain('data-testid="books-progress-unavailable"')
      expect(h).toMatch(/role="status"[^>]*data-testid="books-progress-unavailable"/)
      expect(h).toContain('내 학습 진행을 불러오지 못했어요')
      const a = h.match(/<a [^>]*data-testid="books-progress-reload"[^>]*>/)?.[0] ?? ''
      expect(a).toContain('href="/library/books"')
      expect(a).toContain('min-h-[44px]')
      expect(a).toContain('focus-visible:ring-2')
      expect(h).toContain('data-testid="explorer-books"')
      expect(h).toContain('>b1<')
      expect(h).toContain('>b2<')
      // 히어로 「내 학습」 통계(「N권」)를 말하지 않는다
      expect(h).not.toMatch(/\d+권/)
      expect(h).not.toContain('PRIVATE_')
    })
  }
  it('성공 → 안내 없음, 진행 상태 · 내 학습 수 그대로', async () => {
    const h = await html()
    expect(h).not.toContain('books-progress-unavailable')
    expect(h).toContain('data-state="in_progress"')
    expect(h).toContain('1권 읽는 중')
  })
  it('splits a large book catalog across several progress reads', async () => {
    const original = BOOKS.length
    try {
      for (let i = 0; i < 400; i++) {
        BOOKS.push({ ...BOOKS[0], id: String(i).padStart(36, '0') })
      }
      const rendered = await html()
      expect(ctl.reads.filter(table => table === 'texts').length).toBeGreaterThan(1)
      expect(rendered).not.toContain('books-progress-unavailable')
    } finally {
      BOOKS.length = original
    }
  })
  it('비로그인 → 진행 조회 0회, 안내 없음', async () => {
    ctl.user = null
    const h = await html()
    expect(ctl.reads).not.toContain('texts')
    expect(ctl.reads).not.toContain('comic_read_progress')
    expect(h).not.toContain('books-progress-unavailable')
  })
})

describe('/library/books — existing reader resume priority (T-0524)', () => {
  it.each([
    { statuses: ['not_started', 'in_progress'], state: 'in_progress', chapter: 2, label: '이어서 학습' },
    { statuses: ['in_progress', 'not_started'], state: 'in_progress', chapter: 1, label: '이어서 학습' },
    { statuses: ['not_started', 'in_progress', 'in_progress'], state: 'in_progress', chapter: 2, label: '이어서 학습' },
    { statuses: ['completed', 'not_started', 'in_progress'], state: 'in_progress', chapter: 3, label: '이어서 학습' },
    { statuses: ['not_started', 'not_started'], state: 'enrolled', chapter: 1, label: '학습 시작' },
    { statuses: ['completed', 'not_started', 'not_started'], state: 'in_progress', chapter: 2, label: '이어서 학습' },
    { statuses: ['completed', 'completed'], state: 'completed', chapter: 1, label: '다시 학습' },
    // conquered(정복) 장은 읽기 완료다 — 「이어서 학습」 대상이 되거나 진행률을 깎지 않는다
    { statuses: ['conquered', 'completed'], state: 'completed', chapter: 1, label: '다시 학습' },
    { statuses: ['conquered', 'not_started'], state: 'in_progress', chapter: 2, label: '이어서 학습' },
    { statuses: ['completed', 'conquered', 'in_progress'], state: 'in_progress', chapter: 3, label: '이어서 학습' },
    // extracted(단어 추출) 장은 읽던 장이다 — 재개 라우트처럼 아직 시작하지 않은 장보다 먼저 연다
    { statuses: ['not_started', 'extracted'], state: 'in_progress', chapter: 2, label: '이어서 학습' },
  ])('$statuses → $state, chapter $chapter', async ({ statuses, state, chapter, label }) => {
    ctl.chapters = statuses.map((status, index) => ({ id: `t${index + 1}`, library_book_id: 'b1', chapter_idx: index + 1, status }))
    const h = await html()
    const book = h.match(/<li[^>]*>b1<a[^>]*>[^<]*<\/a><\/li>/)?.[0] ?? ''
    expect(book).toContain(`data-state="${state}"`)
    expect(book).toContain(`href="/text/t${chapter}?mode=read"`)
    expect(book).toContain(`>${label}</a>`)
    expect(ctl.reads.filter((table) => table === 'texts')).toHaveLength(1)
  })
})
