// apps/web/src/app/(main)/comics/adapted/__tests__/progress-read-unavailable.test.tsx
// T-0445 — 내 등록(texts) · 만화 진도(comic_read_progress) 조회 실패를 「미등록 · 0%」로 접지 않는다.
//   실제 /comics/adapted page.tsx + 실제 AreaHero. 대역: Supabase 클라이언트(표마다 결과 통제) · 만화 카탈로그 ·
//   LibraryBrowseFrame(통과) · ComicsTabs(null) · ComicsBrowser(받은 items 의 버튼 문구 · 링크만 그린다).
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Mode = 'ok' | 'error' | 'throw'
const ctl = vi.hoisted(() => ({ user: 'u1' as string | null, texts: 'ok' as Mode, prog: 'ok' as Mode, reads: [] as string[] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: ctl.user ? { id: ctl.user } : null }, error: null }) },
    from(table: string) {
      const res = (): unknown => {
        ctl.reads.push(table)
        const mode = table === 'texts' ? ctl.texts : table === 'comic_read_progress' ? ctl.prog : 'ok'
        if (mode === 'throw') throw new Error(`PRIVATE_${table}_REJECTION`)
        if (mode === 'error') return { data: null, error: { message: `PRIVATE_${table}_ERROR` } }
        if (table === 'texts') return { data: [{ id: 't1', library_book_id: 'B', chapter_idx: 1, status: 'in_progress' }], error: null }
        if (table === 'comic_read_progress') return { data: [{ library_book_id: 'B', last_index: 30, panels_total: 60, completed_at: null }], error: null }
        return { data: null, error: null }
      }
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'order']) chain[m] = () => chain
      chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => { try { return Promise.resolve(res()).then(ok, bad) } catch (e) { return Promise.reject(e).then(ok, bad) } }
      return chain
    },
  }),
}))
vi.mock('@/lib/comic/catalog', () => ({
  fetchComicCatalogResult: async () => ({
    failed: false,
    items: [
      { bookId: 'B', title: 'Book B', author: 'Auth', vLevel: 4, panelsTotal: 60, coverArt: null },
      { bookId: 'C', title: 'Book C', author: 'Auth', vLevel: 5, panelsTotal: 40, coverArt: null },
    ],
  }),
}))
vi.mock('@/components/library/LibraryBrowseFrame', () => ({ LibraryBrowseFrame: ({ children }: { children: ReactNode }) => <div>{children}</div> }))
vi.mock('@/components/comic/ComicsTabs', () => ({ ComicsTabs: () => null }))
vi.mock('@/components/library/browse/ComicsBrowser', () => ({
  ComicsBrowser: ({ items }: { items: Array<{ bookId: string; ctaLabel: string; href: string; progressPct: number }> }) => (
    <ul data-testid="browser">{items.map((i) => <li key={i.bookId} data-href={i.href} data-pct={i.progressPct}>{i.bookId}:{i.ctaLabel}</li>)}</ul>
  ),
}))

import Page from '../page'

const html = async () => renderToStaticMarkup(await Page())
beforeEach(() => { ctl.user = 'u1'; ctl.texts = 'ok'; ctl.prog = 'ok'; ctl.reads = [] })

describe('/comics/adapted — 내 진행 조회 실패 (T-0445)', () => {
  for (const [which, mode] of [['texts', 'error'], ['texts', 'throw'], ['prog', 'error'], ['prog', 'throw']] as const) {
    it(`${which} ${mode} → 페이지 유지 · role=status 안내 · /comics/adapted 다시 불러오기(<a>, 44px) · 카탈로그 유지 · 「보는 중」 없음`, async () => {
      if (which === 'texts') ctl.texts = mode; else ctl.prog = mode
      const h = await html()
      expect(h).toMatch(/role="status"[^>]*data-testid="comics-progress-unavailable"/)
      expect(h).toContain('내 진행을 불러오지 못했어요')
      const a = h.match(/<a [^>]*data-testid="comics-progress-reload"[^>]*>/)?.[0] ?? ''
      expect(a).toContain('href="/comics/adapted"')
      expect(a).toContain('min-h-[44px]')
      expect(a).toContain('focus-visible:ring-2')
      expect(h).toContain('data-testid="browser"')
      expect(h).toContain('>B:')
      expect(h).toContain('>C:')
      expect(h).not.toContain('보는 중')
      expect(h).not.toContain('PRIVATE_')
    })
  }
  it('성공 → 안내 없음, 등록 도서는 「이어서 보기」 + 리더 링크, 「보는 중」 표시', async () => {
    const h = await html()
    expect(h).not.toContain('comics-progress-unavailable')
    expect(h).toContain('data-href="/text/t1/comic"')
    expect(h).toContain('B:이어서 보기')
    expect(h).toContain('보는 중')
  })
  it('비로그인 → 진행 조회 0회, 안내 없음', async () => {
    ctl.user = null
    const h = await html()
    expect(ctl.reads).toEqual([])
    expect(h).not.toContain('comics-progress-unavailable')
  })
})
