// apps/web/src/app/api/vocab/[setId]/spread/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const SET_ID = '11111111-1111-1111-1111-111111111111'
const BOOK = 'a81fc0a5-7c5d-4bab-85cf-f8f3bc91704c'
let setRow: Record<string, unknown>
let bookRow: Record<string, unknown> | null
const fromCalls: string[] = []

function chain(result: { data: unknown; error: unknown }) {
  const c: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'in', 'order', 'range', 'limit']) c[k] = () => c
  c.maybeSingle = () => Promise.resolve(result)
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res)
  return c
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (t: string) => {
      fromCalls.push(t)
      if (t === 'shared_word_sets') return chain({ data: setRow, error: null })
      if (t === 'library_books') return chain({ data: bookRow, error: null })
      return chain({ data: [], error: null })
    },
  }),
}))

import { GET } from '../route'

describe('GET /api/vocab/[setId]/spread — source gate', () => {
  beforeEach(() => {
    fromCalls.length = 0
    setRow = { id: SET_ID, title: 't', is_published: true, category: 'library_book', curation_query: { book_id: BOOK }, slug: `book-${BOOK}-ch-1` }
  })
  it('404s and reads no words when the source book is unpublished', async () => {
    bookRow = { status: 'ready', copyright_safe_in_kr: true }
    const res = await GET(new Request('http://x'), { params: { setId: SET_ID } })
    expect(res.status).toBe(404)
    expect(fromCalls).not.toContain('shared_words')
  })
  it('404s when the book is not copyright safe', async () => {
    bookRow = { status: 'published', copyright_safe_in_kr: false }
    const res = await GET(new Request('http://x'), { params: { setId: SET_ID } })
    expect(res.status).toBe(404)
    expect(fromCalls).not.toContain('shared_words')
  })
  it('proceeds to read words when the book is published and safe', async () => {
    bookRow = { status: 'published', copyright_safe_in_kr: true }
    await GET(new Request('http://x'), { params: { setId: SET_ID } })
    expect(fromCalls).toContain('shared_words')
  })
})
