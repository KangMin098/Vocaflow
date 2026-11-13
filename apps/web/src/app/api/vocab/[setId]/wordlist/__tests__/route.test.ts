// apps/web/src/app/api/vocab/[setId]/wordlist/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const SET_ID = '11111111-1111-1111-1111-111111111111'
const BOOK = 'a81fc0a5-7c5d-4bab-85cf-f8f3bc91704c'
const BY_SA = [{ title: 'NGSL', license: 'CC BY-SA 4.0', rights_status: 'attribution_required_share_alike' }]
let setRow: Record<string, unknown>
let bookRow: Record<string, unknown> | null
let selectedSetCols = ''
const fromCalls: string[] = []

function chain(result: { data: unknown; error: unknown }, onSelect?: (cols: string) => void) {
  const c: Record<string, unknown> = {}
  for (const k of ['eq', 'in', 'order', 'range', 'limit']) c[k] = () => c
  c.select = (cols: string) => {
    onSelect?.(cols)
    return c
  }
  c.maybeSingle = () => Promise.resolve(result)
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res)
  return c
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (t: string) => {
      fromCalls.push(t)
      if (t === 'shared_word_sets') return chain({ data: setRow, error: null }, (cols) => (selectedSetCols = cols))
      if (t === 'library_books') return chain({ data: bookRow, error: null })
      return chain({ data: [{ word: 'the', sort_order: 1 }], error: null })
    },
  }),
}))

import { GET } from '../route'

describe('GET /api/vocab/[setId]/wordlist — source gate', () => {
  beforeEach(() => {
    fromCalls.length = 0
    setRow = { id: SET_ID, title: 't', is_published: true, category: 'library_book', curation_query: { book_id: BOOK }, source_attributions: BY_SA }
  })
  it('selects category so the source gate can see derived sets', async () => {
    bookRow = { status: 'published', copyright_safe_in_kr: true }
    await GET(new Request('http://x'), { params: { setId: SET_ID } })
    expect(selectedSetCols.split(',').map((s) => s.trim())).toEqual(expect.arrayContaining(['category', 'curation_query']))
  })
  it('404s and reads no words when the source book is missing', async () => {
    bookRow = null
    const res = await GET(new Request('http://x'), { params: { setId: SET_ID } })
    expect(res.status).toBe(404)
    expect(fromCalls).not.toContain('shared_words')
  })
  it('404s when the source book is unpublished or not copyright safe', async () => {
    for (const b of [{ status: 'ready', copyright_safe_in_kr: true }, { status: 'published', copyright_safe_in_kr: false }]) {
      fromCalls.length = 0
      bookRow = b
      const res = await GET(new Request('http://x'), { params: { setId: SET_ID } })
      expect(res.status).toBe(404)
      expect(fromCalls).not.toContain('shared_words')
    }
  })
  it('serves the CSV when the source is published and safe', async () => {
    bookRow = { status: 'published', copyright_safe_in_kr: true }
    const res = await GET(new Request('http://x'), { params: { setId: SET_ID } })
    expect(res.status).toBe(200)
    expect((await res.text()).split('\n')).toContain('the')
  })
})
