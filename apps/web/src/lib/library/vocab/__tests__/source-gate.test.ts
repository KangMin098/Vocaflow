// apps/web/src/lib/library/vocab/__tests__/source-gate.test.ts
import { describe, expect, it, vi } from 'vitest'
import { isDerivedSetSourceServable } from '../source-gate'

function db(row: unknown, error: unknown = null) {
  const eq = vi.fn(() => ({ maybeSingle: () => Promise.resolve({ data: row, error }) }))
  const from = vi.fn(() => ({ select: () => ({ eq }) }))
  return { client: { from }, from, eq }
}

const BOOK = 'a81fc0a5-7c5d-4bab-85cf-f8f3bc91704c'

describe('isDerivedSetSourceServable', () => {
  it('passes non-derived sets without a query', async () => {
    const m = db(null)
    expect(await isDerivedSetSourceServable(m.client, { category: 'csat', curation_query: {} })).toBe(true)
    expect(m.from).not.toHaveBeenCalled()
  })
  it('blocks a library_book set whose book was unpublished (ready)', async () => {
    const m = db({ status: 'ready', copyright_safe_in_kr: true })
    expect(await isDerivedSetSourceServable(m.client, { category: 'library_book', curation_query: { book_id: BOOK } })).toBe(false)
    expect(m.from).toHaveBeenCalledWith('library_books')
    expect(m.eq).toHaveBeenCalledWith('id', BOOK)
  })
  it('blocks a published book that is not copyright safe', async () => {
    const m = db({ status: 'published', copyright_safe_in_kr: false })
    expect(await isDerivedSetSourceServable(m.client, { category: 'library_book', curation_query: { book_id: BOOK } })).toBe(false)
  })
  it('allows a published, copyright-safe book', async () => {
    const m = db({ status: 'published', copyright_safe_in_kr: true })
    expect(await isDerivedSetSourceServable(m.client, { category: 'library_book', curation_query: { book_id: BOOK } })).toBe(true)
  })
  it('fails closed on missing id, missing row or error', async () => {
    expect(await isDerivedSetSourceServable(db(null).client, { category: 'library_book', curation_query: {} })).toBe(false)
    expect(await isDerivedSetSourceServable(db(null).client, { category: 'library_book', curation_query: { book_id: BOOK } })).toBe(false)
    expect(await isDerivedSetSourceServable(db({ status: 'published', copyright_safe_in_kr: true }, { message: 'x' }).client, { category: 'library_book', curation_query: { book_id: BOOK } })).toBe(false)
  })
  it('gates library_article sets on library_articles', async () => {
    const m = db({ status: 'queued', copyright_safe_in_kr: true })
    expect(await isDerivedSetSourceServable(m.client, { category: 'library_article', curation_query: { article_id: 'x' } })).toBe(false)
    expect(m.from).toHaveBeenCalledWith('library_articles')
  })
})
