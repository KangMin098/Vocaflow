// apps/web/src/lib/library/__tests__/withdrawn.test.ts
// WP-A 회수 자료 헬퍼 — 임베드 null = 회수, 내 행으로만 요약, 구독 분할. 순수 함수.
import { describe, expect, it } from 'vitest'
import { bookTitleFromChapterTitle, classifyEmbed, partitionByEmbed, summarizeWithdrawnBook, WITHDRAWN_LABEL } from '../withdrawn'
import { fetchSimilarPublishedBooks, findWithdrawnBook } from '../withdrawn-queries'
import type { SupabaseClient } from '@supabase/supabase-js'

type Res = { data: unknown; error: { message: string } | null }
function fake(tables: Record<string, Res>): SupabaseClient {
  return {
    from: (t: string) => {
      const r = tables[t] ?? { data: [], error: null }
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit']) c[m] = () => c
      c.maybeSingle = () => Promise.resolve(r)
      c.then = (f: (x: Res) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(r).then(f, rej)
      return c
    },
  } as unknown as SupabaseClient
}

describe('withdrawn helper', () => {
  it('label and embed classification', () => {
    expect(WITHDRAWN_LABEL).toBe('회수됨')
    expect(classifyEmbed(null)).toBe('withdrawn')
    expect(classifyEmbed(undefined)).toBe('withdrawn')
    expect(classifyEmbed({ id: 'x' })).toBe('live')
  })
  it('strips chapter suffix from own text titles', () => {
    expect(bookTitleFromChapterTitle('Twenty Years After — Chapter 28')).toBe('Twenty Years After')
    expect(bookTitleFromChapterTitle('Plain - chapter 3')).toBe('Plain')
    expect(bookTitleFromChapterTitle('  ')).toBeNull()
  })
  it('summarizes progress from own rows only', () => {
    const s = summarizeWithdrawnBook('b1', [
      { title: 'Book — Chapter 1', chapter_idx: 1, status: 'completed', updated_at: '2026-11-01', cefr_level: 'B1' },
      { title: 'Book — Chapter 2', chapter_idx: 2, status: 'in_progress', updated_at: '2026-11-03', cefr_level: 'B1' },
      { title: 'Book — Chapter 3', chapter_idx: 3, status: 'not_started', updated_at: null, cefr_level: null },
    ])
    expect(s).toEqual({ bookId: 'b1', displayTitle: 'Book', enrolledChapters: 3, completedChapters: 1, inProgressChapters: 1, lastStudiedAt: '2026-11-03', cefrLevel: 'B1' })
  })
  it('custom done predicate · no titles · no rows', () => {
    const s = summarizeWithdrawnBook('b', [{ chapter_idx: 1, status: 'conquered' }], (st) => st === 'conquered')
    expect(s?.completedChapters).toBe(1)
    expect(s?.displayTitle).toBe('이름을 확인할 수 없는 책')
    expect(summarizeWithdrawnBook('b', [])).toBeNull()
  })
  it('partitions rows by embed', () => {
    const rows = [{ id: 1, e: { a: 1 } }, { id: 2, e: null }]
    const p = partitionByEmbed(rows, (r) => r.e)
    expect(p.live.map((x) => x.row.id)).toEqual([1])
    expect(p.withdrawn.map((x) => x.id)).toEqual([2])
  })
})

describe('withdrawn queries', () => {
  const own: Res = { data: [{ title: 'B — Chapter 1', chapter_idx: 1, status: 'completed', updated_at: null, cefr_level: 'A2' }], error: null }
  it('book hidden without error + own rows → withdrawn summary', async () => {
    const s = await findWithdrawnBook(fake({ library_books: { data: null, error: null }, texts: own }), 'u', 'b')
    expect(s?.displayTitle).toBe('B')
    expect(s?.completedChapters).toBe(1)
  })
  it('lookup error is not withdrawn; visible book is not withdrawn; no own rows is not withdrawn', async () => {
    expect(await findWithdrawnBook(fake({ library_books: { data: null, error: { message: 'x' } }, texts: own }), 'u', 'b')).toBeNull()
    expect(await findWithdrawnBook(fake({ library_books: { data: { id: 'b' }, error: null }, texts: own }), 'u', 'b')).toBeNull()
    expect(await findWithdrawnBook(fake({ library_books: { data: null, error: null }, texts: { data: [], error: null } }), 'u', 'b')).toBeNull()
    expect(await findWithdrawnBook(fake({ library_books: { data: null, error: null }, texts: { data: null, error: { message: 'x' } } }), 'u', 'b')).toBeNull()
  })
  it('similar books: rows · error=null · empty=[]', async () => {
    const ok = await fetchSimilarPublishedBooks(fake({ library_books: { data: [{ id: 'p', title: 'P', author: null, cefr_band: 'B1' }], error: null } }), 'B1')
    expect(ok).toEqual([{ id: 'p', title: 'P', author: null, cefrBand: 'B1' }])
    expect(await fetchSimilarPublishedBooks(fake({ library_books: { data: null, error: { message: 'x' } } }), 'B1')).toBeNull()
    expect(await fetchSimilarPublishedBooks(fake({ library_books: { data: [], error: null } }), null)).toEqual([])
  })
})
