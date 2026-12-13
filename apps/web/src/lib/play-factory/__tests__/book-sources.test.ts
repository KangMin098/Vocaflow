// apps/web/src/lib/play-factory/__tests__/book-sources.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('no client in tests') } }))

import { PLAY_BOOK_SOURCES, bookSourceOf, pagesBlocker } from '../book-sources'
import { PICTURE_BOOK_FILTER, tallyBank } from '../book-sources-server'

describe('Play picture-book sources', () => {
  it('lists representative sources beyond StoryWeaver and says which importers keep page pictures', () => {
    expect(PLAY_BOOK_SOURCES.map(s => s.id)).toEqual(expect.arrayContaining(['storyweaver', 'book_dash', 'african_storybook', 'lets_read', 'gdl', 'room_to_read']))
    // 2026-12-13 쪽 그림 입고기 — Book Dash(PDF 렌더)·African Storybook·Let's Read·GDL(EPUB 그림)
    expect(PLAY_BOOK_SOURCES.filter(s => s.ingest === 'pages').map(s => s.id)).toEqual(['storyweaver', 'book_dash', 'african_storybook', 'lets_read', 'gdl', 'room_to_read'])
    expect(PLAY_BOOK_SOURCES.filter(s => s.ingest === 'text_only').map(s => s.id)).toEqual(['bloom', 'gutenberg'])
    expect(bookSourceOf('book_dash')?.ingest).toBe('pages')
    expect(bookSourceOf('nope')).toBeNull()
  })

  it('links only to collection screens that exist', () => {
    for (const s of PLAY_BOOK_SOURCES) {
      if (s.orderHref) expect(s.orderHref).toMatch(/^\/admin\/curation\?(view=collect&method=(storyweaver|id)|line=sourcing)$/)
    }
  })

  it('blocks a book only when it has no page pictures', () => {
    expect(pagesBlocker('book_dash', 3)).toBeNull()
    expect(pagesBlocker('bloom', 0)).toContain('글만 저장')
    expect(pagesBlocker('book_dash', 0)).toContain('다시 입고')
    expect(pagesBlocker('storyweaver', 0)).toContain('다시 입고')
    expect(pagesBlocker('mystery', 0)).toContain('mystery')
  })

  it('counts bank books per source, with pictures and at V0-1', () => {
    expect(tallyBank([
      { source: 'storyweaver', book_v_level: 2, first_page: { url: 'x' } },
      { source: 'book_dash', book_v_level: 1, first_page: null },
      { source: 'book_dash', book_v_level: 5, first_page: null },
    ])).toEqual({ storyweaver: { bank: 1, bankWithPages: 1, bankV01: 0 }, book_dash: { bank: 2, bankWithPages: 0, bankV01: 1 } })
  })

  it('keeps adult Gutenberg classics out of the picture-book filter', () => {
    expect(PICTURE_BOOK_FILTER).toContain('and(source.eq.gutenberg,age_band.eq.kids,is_picture_book.eq.true)')
    expect(PICTURE_BOOK_FILTER).not.toMatch(/source\.in\.\([^)]*gutenberg/)
  })
})
