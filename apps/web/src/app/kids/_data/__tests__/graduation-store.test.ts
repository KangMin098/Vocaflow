// apps/web/src/app/kids/_data/__tests__/graduation-store.test.ts
import { beforeEach, describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { memoryGraduationStore, supabaseGraduationStore } from '../graduation-store'
import type { GraduationAttempt } from '@/lib/play-content/graduation'

type Row = Record<string, unknown>
const child = 'child-1', guardian = 'guardian-1'
const results = { listen: true, read: false, speak: true, write: true }
let rows: Row[], inserts: Row[], insertError: unknown, calls: [string, unknown[]][]

/** 작은 PostgREST 흉내 — eq 는 실제로 거르고, insert 는 부분 유니크(child_id, seoul_day) WHERE NOT preview 를 흉내 낸다. */
function fakeDb(): SupabaseClient {
  return { from(table: string) {
    const filters: [string, unknown][] = []
    const query = {
      select: (...args: unknown[]) => { calls.push([`${table}.select`, args]); return query },
      eq: (key: string, value: unknown) => { calls.push([`${table}.eq`, [key, value]]); filters.push([key, value]); return query },
      order: () => query,
      limit: async () => ({ data: rows.filter(row => filters.every(([key, value]) => row[key] === value)), error: null }),
      insert: async (row: Row) => {
        calls.push([`${table}.insert`, [row]]); inserts.push(row)
        if (insertError) return { error: insertError }
        if (!row.preview && rows.some(other => !other.preview && other.child_id === row.child_id && other.seoul_day === row.seoul_day)) return { error: { code: '23505' } }
        rows.push(row)
        return { error: null }
      },
    }
    return query
  } } as unknown as SupabaseClient
}

const attempt = (over: Partial<GraduationAttempt> = {}): GraduationAttempt => ({ id: 'a-1', childId: child, setId: 'set-1', day: '2026-12-14', at: '2026-12-14T01:00:00.000Z', results, preview: false, ...over })

beforeEach(() => { rows = []; inserts = []; insertError = null; calls = [] })

describe('play_graduation_attempts adapter', () => {
  it('writes through the write client only and reads back guardian-bound rows', async () => {
    const read = fakeDb(), write = fakeDb()
    let readInserts = 0
    const guardedRead = { from: (t: string) => { const q = read.from(t) as unknown as Record<string, unknown>; return { ...q, insert: () => { readInserts++ } } } } as unknown as SupabaseClient
    const store = supabaseGraduationStore(guardedRead, write)
    expect(await store.insert(guardian, attempt(), { listen: [] } as never)).toBe(true)
    expect(readInserts).toBe(0)
    expect(inserts[0]).toEqual({ id: 'a-1', child_id: child, guardian_id: guardian, set_id: 'set-1', seoul_day: '2026-12-14', results, responses: { listen: [] }, preview: false, created_at: '2026-12-14T01:00:00.000Z' })
    expect(await store.list(guardian, child)).toEqual([attempt()])
    expect(calls).toContainEqual(['play_graduation_attempts.eq', ['child_id', child]])
    expect(calls).toContainEqual(['play_graduation_attempts.eq', ['guardian_id', guardian]])
  })
  it('maps 23505 on the same Seoul day to false, but previews and other errors differ', async () => {
    const store = supabaseGraduationStore(fakeDb(), fakeDb())
    expect(await store.insert(guardian, attempt())).toBe(true)
    expect(await store.insert(guardian, attempt({ id: 'a-2', at: '2026-12-14T05:00:00.000Z' }))).toBe(false)
    expect(await store.insert(guardian, attempt({ id: 'a-3', preview: true }))).toBe(true)
    insertError = { code: '42501' }
    await expect(store.insert(guardian, attempt({ id: 'a-4', day: '2026-12-15' }))).rejects.toThrow('not saved')
  })
  it('drops other-guardian and malformed rows; read errors throw', async () => {
    rows = [
      { id: 'x', child_id: child, guardian_id: 'other', set_id: 's', seoul_day: '2026-12-13', results, preview: false, created_at: '2026-12-13T00:00:00Z' },
      { id: 'y', child_id: child, guardian_id: guardian, set_id: 's', seoul_day: '2026-12-13', results: { listen: true }, preview: false, created_at: '2026-12-13T00:00:00Z' },
      { id: 'z', child_id: child, guardian_id: guardian, set_id: 's', seoul_day: '2026-12-13', results, preview: false, created_at: '2026-12-13T00:00:00+00:00' },
    ]
    expect((await supabaseGraduationStore(fakeDb(), fakeDb()).list(guardian, child)).map(row => row.id)).toEqual(['z'])
    const broken = { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: null, error: { code: 'x' } }) }) }) }) }) }) } as unknown as SupabaseClient
    await expect(supabaseGraduationStore(broken, fakeDb()).list(guardian, child)).rejects.toThrow()
  })
  it('memory implementation keeps the same one-real-attempt-per-day rule', async () => {
    const store = memoryGraduationStore()
    expect(await store.insert(guardian, attempt())).toBe(true)
    expect(await store.insert(guardian, attempt({ id: 'a-2' }))).toBe(false)
    expect(await store.list(guardian, child)).toHaveLength(1)
  })
})
