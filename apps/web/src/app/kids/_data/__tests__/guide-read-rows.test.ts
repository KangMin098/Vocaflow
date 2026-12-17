// apps/web/src/app/kids/_data/__tests__/guide-read-rows.test.ts
// 꾸러미가 수백 권이어도 이끎(guide)이 붙은 최신 판만 본문을 읽는다 — 최신 판에 guide 가 없으면 옛 판으로 되살리지 않는다.
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
import { readGuideRows } from '../guide-server'

type Row = { book_id: string; status: string; revision: number; elements: Record<string, unknown> }
const rows: Row[] = [
  { book_id: 'a', status: 'draft', revision: 2, elements: { level: 1 } },
  { book_id: 'a', status: 'draft', revision: 1, elements: { level: 1, guide: { island: 1 } } },
  { book_id: 'b', status: 'draft', revision: 3, elements: { level: 1, guide: { island: 2 } } },
  { book_id: 'c', status: 'draft', revision: 1, elements: { level: 1 } },
]

function fakeDb() {
  const selects: string[] = []
  const db = { from: (table: string) => {
    let cols = '', guided = false
    const q = {
      select: (c: string) => { cols = c; selects.push(c); return q }, in: () => q, order: () => q,
      not: (col: string) => { guided = col === 'elements->guide'; return q },
      range: async () => {
        if (table === 'library_books') return { data: [], error: null }
        const data = rows.filter(r => !guided || r.elements.guide).map(r => cols.includes('elements') ? r : { book_id: r.book_id, revision: r.revision })
        return { data, error: null }
      },
    }
    return table === 'library_books' ? { select: () => ({ in: async () => ({ data: [{ id: 'b', title: 'B' }], error: null }) }) } : q
  } }
  return { db, selects }
}

describe('readGuideRows', () => {
  it('reads bodies only for guided rows and keeps the newest revision only', async () => {
    const { db, selects } = fakeDb()
    const out = await readGuideRows(db as never, ['draft'])
    expect(out.bundles.map(r => `${r.book_id}:${r.revision}`)).toEqual(['b:3'])
    expect(selects[0]).toBe('book_id,revision')
    expect([...out.books.keys()]).toEqual(['b'])
  })
})
