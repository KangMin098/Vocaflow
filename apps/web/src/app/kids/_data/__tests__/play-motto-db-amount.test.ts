// apps/web/src/app/kids/_data/__tests__/play-motto-db-amount.test.ts
// 읽은 양 칸(way·source·word_count·listened_seconds·page_count·quick_pages) 쓰기·읽기와, 칸이 없는 DB 에서 옛 칸으로 다시 하기.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
vi.mock('server-only', () => ({}))
import { amountColumns, amountFields, createSupabaseBookReads, missingAmountColumns } from '../play-motto-db'

type Row = Record<string, unknown>
const child = 'child-1', guardian = 'guardian-1'
const AMOUNT = ['way', 'source', 'word_count', 'listened_seconds', 'page_count', 'quick_pages']
let rows: Row[], inserts: Row[], selects: string[], hasColumns: boolean, missingCode: string

/** 칸이 없으면 insert 는 PGRST204, select 는 42703 을 돌려주는 흉내. */
function fakeDb(): SupabaseClient {
  return { from() {
    let columns = ''
    const query = {
      select: (value: string) => { columns = value; selects.push(value); return query },
      eq: () => query,
      order: () => query,
      limit: async () => !hasColumns && AMOUNT.some(c => columns.split(',').includes(c)) ? { data: null, error: { code: '42703' } } : { data: rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => columns.split(',').includes(key)))), error: null },
      insert: async (row: Row) => {
        inserts.push(row)
        if (!hasColumns && AMOUNT.some(c => c in row)) return { error: { code: missingCode } }
        rows.push(row)
        return { error: null }
      },
    }
    return query
  } } as unknown as SupabaseClient
}

beforeEach(() => { rows = []; inserts = []; selects = []; hasColumns = true; missingCode = 'PGRST204' })

const entry = { childId: child, bookId: 'b1', mode: 'alone' as const, questionFirstResponses: [], at: '2026-12-21T01:00:00Z', way: 'together' as const, source: 'more' as const, wordCount: 120, pageCount: 8, quickPages: 2 }

describe('읽은 양 칸', () => {
  it('새 칸을 함께 쓰고 다시 읽는다', async () => {
    const port = createSupabaseBookReads(fakeDb(), guardian)
    await port.record(entry)
    expect(inserts[0]).toMatchObject({ way: 'together', source: 'more', word_count: 120, listened_seconds: null, page_count: 8, quick_pages: 2 })
    const [read] = await port.list(child)
    expect(read).toMatchObject({ way: 'together', source: 'more', wordCount: 120, pageCount: 8, quickPages: 2 })
    expect(read.listenedSeconds).toBeUndefined()
  })
  it.each(['42703', 'PGRST204'])('칸이 없으면(%s) 옛 칸으로 다시 쓰고 읽는다', async code => {
    hasColumns = false; missingCode = code
    const port = createSupabaseBookReads(fakeDb(), guardian)
    await port.record(entry)
    expect(inserts).toHaveLength(2)
    expect(Object.keys(inserts[1]).some(key => AMOUNT.includes(key))).toBe(false)
    const list = await port.list(child)
    expect(selects).toHaveLength(2)
    expect(list[0]).toMatchObject({ bookId: 'b1', mode: 'alone' })
    expect(list[0].way).toBeUndefined()
  })
  it('다른 오류는 다시 하지 않고 실패한다', () => {
    expect(missingAmountColumns({ code: '42501' })).toBe(false)
    expect(missingAmountColumns(null)).toBe(false)
  })
  it('범위 밖·모르는 값은 버린다(쪽 수 없는 빠른 쪽 수도)', () => {
    expect(amountFields({ way: 'run', source: 'x', word_count: -1, listened_seconds: 7201, page_count: null, quick_pages: 3 })).toEqual({})
    expect(amountFields({ way: 'listen', source: 'listen-only', word_count: 100000, listened_seconds: 7200, page_count: 4, quick_pages: 5 })).toEqual({ way: 'listen', source: 'listen-only', wordCount: 100000, listenedSeconds: 7200 })
    expect(amountColumns({ ...entry, quickPages: 9 })).toMatchObject({ page_count: null, quick_pages: null })
  })
})
