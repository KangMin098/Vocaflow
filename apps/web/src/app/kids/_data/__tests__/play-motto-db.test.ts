// apps/web/src/app/kids/_data/__tests__/play-motto-db.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
vi.mock('server-only', () => ({}))
import { createSupabaseBookReads, createSupabaseOutputConfirmations, mottoEventsFrom } from '../play-motto-db'

type Row = Record<string, unknown>
const child = 'child-1', guardian = 'guardian-1'
let tables: Record<string, Row[]>, inserts: { table: string; row: Row }[], insertError: unknown, calls: { table: string; method: string; args: unknown[] }[]

/** 아주 작은 PostgREST 흉내 — eq 는 실제로 거르고, insert 는 기록하며 UNIQUE(child_id, clip_id) 를 흉내 낸다. */
function fakeDb(): SupabaseClient {
  return { from(table: string) {
    const filters: [string, unknown][] = []
    let descending = false
    const rows = () => (tables[table] ?? []).filter(row => filters.every(([key, value]) => row[key] === value))
    const query = {
      select: (...args: unknown[]) => { calls.push({ table, method: 'select', args }); return query },
      eq: (key: string, value: unknown) => { calls.push({ table, method: 'eq', args: [key, value] }); filters.push([key, value]); return query },
      order: (_key: string, opts?: { ascending?: boolean }) => { descending = opts?.ascending === false; return query },
      limit: async () => { const out = rows(); return { data: descending ? [...out].reverse() : out, error: null } },
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      insert: async (row: Row) => {
        inserts.push({ table, row })
        if (insertError) return { error: insertError }
        if (table === 'play_output_confirmations' && (tables[table] ?? []).some(other => other.child_id === row.child_id && other.clip_id === row.clip_id)) return { error: { code: '23505' } }
        ;(tables[table] ??= []).push(row)
        return { error: null }
      },
    }
    return query
  } } as unknown as SupabaseClient
}

beforeEach(() => { tables = {}; inserts = []; insertError = null; calls = [] })

describe('play_book_reads adapter', () => {
  it('writes guardian-bound rows and reads them back oldest first', async () => {
    const port = createSupabaseBookReads(fakeDb(), guardian)
    await port.record({ childId: child, bookId: 'b-2', mode: 'aloud', questionFirstResponses: [], at: '2026-12-14T02:00:00Z' })
    await port.record({ childId: child, bookId: 'b-1', mode: 'alone', questionFirstResponses: [{ index: 0, choice: 'cat', correct: true }], at: '2026-12-14T01:00:00Z', coverage: 0.98765 })
    expect(inserts[1].row).toMatchObject({ child_id: child, guardian_id: guardian, book_id: 'b-1', mode: 'alone', coverage: 0.9877 })
    tables.play_book_reads.sort((a, b) => String(a.read_at).localeCompare(String(b.read_at)))
    const list = await port.list(child)
    expect(list.map(row => row.bookId)).toEqual(['b-1', 'b-2'])
    expect(list[0]).toMatchObject({ coverage: 0.9877, questionFirstResponses: [{ index: 0, choice: 'cat', correct: true }] })
    expect(calls).toContainEqual({ table: 'play_book_reads', method: 'eq', args: ['guardian_id', guardian] })
  })
  it('rejects invalid input before touching the table and surfaces insert errors', async () => {
    const port = createSupabaseBookReads(fakeDb(), guardian)
    await expect(port.record({ childId: child, bookId: 'bad id!', mode: 'alone', questionFirstResponses: [], at: '2026-12-14T00:00:00Z' })).rejects.toThrow()
    await expect(port.record({ childId: child, bookId: 'b', mode: 'alone', questionFirstResponses: [{ index: 0, choice: 'a', correct: true }, { index: 0, choice: 'b', correct: false }], at: '2026-12-14T00:00:00Z' })).rejects.toThrow()
    expect(inserts).toHaveLength(0)
    insertError = { code: '42501' }
    await expect(port.record({ childId: child, bookId: 'b', mode: 'alone', questionFirstResponses: [], at: '2026-12-14T00:00:00Z' })).rejects.toThrow('not saved')
  })
  it('drops rows of another guardian and malformed rows', async () => {
    tables.play_book_reads = [
      { child_id: child, guardian_id: 'other', book_id: 'x', mode: 'alone', question_first_responses: [], coverage: null, read_at: '2026-12-14T00:00:00Z' },
      { child_id: child, guardian_id: guardian, book_id: 'y', mode: 'weird', question_first_responses: [], coverage: null, read_at: '2026-12-14T00:00:00Z' },
      { child_id: child, guardian_id: guardian, book_id: 'z', mode: 'alone', question_first_responses: [], coverage: '0.9500', read_at: '2026-12-14T00:00:00Z' },
    ]
    const list = await createSupabaseBookReads(fakeDb(), guardian).list(child)
    expect(list).toEqual([{ childId: child, bookId: 'z', mode: 'alone', questionFirstResponses: [], at: '2026-12-14T00:00:00.000Z', coverage: 0.95 }])
  })
})

describe('play_output_confirmations adapter', () => {
  it('confirms once per clip (first time kept), never sends audio, and lists per child', async () => {
    const port = createSupabaseOutputConfirmations(fakeDb(), guardian)
    const first = await port.confirm({ childId: child, clipId: 'clip-1', activityId: 'say-1', word: 'cat', at: '2026-12-14T01:00:00Z' })
    const again = await port.confirm({ childId: child, clipId: 'clip-1', activityId: 'say-1', word: 'cat', at: '2026-12-14T05:00:00Z' })
    expect(first.at).toBe('2026-12-14T01:00:00.000Z')
    expect(again.at).toBe(first.at)
    expect(Object.keys(inserts[0].row).sort()).toEqual(['activity_id', 'child_id', 'clip_id', 'confirmed_at', 'guardian_id', 'word'])
    expect(await port.isConfirmed(child, 'clip-1')).toBe(true)
    expect(await port.isConfirmed(child, 'clip-2')).toBe(false)
    expect(await port.list(child)).toEqual([{ childId: child, clipId: 'clip-1', activityId: 'say-1', word: 'cat', at: '2026-12-14T01:00:00.000Z' }])
    expect(await port.list('child-2')).toEqual([])
  })
  it('drops unsafe words and rejects bad ids or other insert errors', async () => {
    const port = createSupabaseOutputConfirmations(fakeDb(), guardian)
    await port.confirm({ childId: child, clipId: 'clip-3', activityId: 'say-1', word: '<script>', at: '2026-12-14T01:00:00Z' })
    expect(inserts[0].row.word).toBeNull()
    await expect(port.confirm({ childId: child, clipId: 'bad id', activityId: 'a', at: '2026-12-14T01:00:00Z' })).rejects.toThrow()
    insertError = { code: '42501' }
    await expect(port.confirm({ childId: child, clipId: 'clip-4', activityId: 'a', at: '2026-12-14T01:00:00Z' })).rejects.toThrow('not saved')
  })
})

describe('mottoEventsFrom', () => {
  it('counts only independent+unseen correct listen/read/write, independent books once, and confirmed speech', () => {
    const events = mottoEventsFrom([
      { kind: 'listen-story', correct: true, independent: true, unseen: true, at: '2026-12-14T01:00:00Z' },
      { kind: 'listen-story', correct: true, independent: false, unseen: true, at: '2026-12-14T01:01:00Z' },
      { kind: 'read-alone', correct: false, independent: true, unseen: true, at: '2026-12-14T01:02:00Z' },
      { kind: 'write-picture', correct: true, independent: true, unseen: true, at: '2026-12-14T01:03:00Z' },
      { activityId: 'say-1', kind: 'say-picture', correct: true, independent: true, unseen: true, at: '2026-12-14T01:04:00Z' },
    ], [
      { childId: child, bookId: 'b', mode: 'alone', coverage: 0.99, questionFirstResponses: [0, 1, 2].map(index => ({ index, choice: 'x', correct: true })), at: '2026-12-14T02:00:00Z' },
      { childId: child, bookId: 'b', mode: 'alone', coverage: 0.99, questionFirstResponses: [0, 1, 2].map(index => ({ index, choice: 'x', correct: true })), at: '2026-12-14T03:00:00Z' },
    ], [{ childId: child, clipId: 'c', activityId: 'say-1', at: '2026-12-14T04:00:00Z' }])
    expect(events.map(event => event.skill)).toEqual(['listen', 'write', 'read', 'speak'])
  })
  it('speak counts only confirmations matching an independent unseen say-* receipt, once per activity', () => {
    const events = mottoEventsFrom([
      { activityId: 'rep-1', kind: 'repeat', correct: null, independent: false, unseen: true, at: '2026-12-14T01:00:00Z' },
      { activityId: 'say-1', kind: 'say-picture', correct: null, independent: true, unseen: true, at: '2026-12-14T01:01:00Z' },
    ], [], [
      { childId: child, clipId: 'c1', activityId: 'rep-1', at: '2026-12-14T02:00:00Z' },
      { childId: child, clipId: 'c2', activityId: 'say-1', at: '2026-12-14T02:01:00Z' },
      { childId: child, clipId: 'c3', activityId: 'say-1', at: '2026-12-14T02:02:00Z' },
      { childId: child, clipId: 'c4', activityId: 'made-up', at: '2026-12-14T02:03:00Z' },
    ])
    expect(events.filter(event => event.skill === 'speak')).toHaveLength(1)
  })
})

describe('mottoEventsFrom — speak path 1 (device recognizer)', () => {
  it('counts a heard independent unseen say-* receipt once, without a guardian confirmation', () => {
    const events = mottoEventsFrom([
      { activityId: 'say-1', kind: 'say-picture', correct: null, independent: true, unseen: true, heard: true, at: '2026-12-14T01:00:00Z' },
      { activityId: 'say-2', kind: 'say-frame', correct: null, independent: true, unseen: true, heard: false, at: '2026-12-14T01:01:00Z' },
      { activityId: 'say-3', kind: 'say-frame', correct: null, independent: false, unseen: true, heard: true, at: '2026-12-14T01:02:00Z' },
    ], [], [{ childId: child, clipId: 'c', activityId: 'say-1', at: '2026-12-14T02:00:00Z' }])
    expect(events.filter(event => event.skill === 'speak')).toEqual([{ skill: 'speak', at: '2026-12-14T01:00:00.000Z' }])
  })
})

describe('mottoEventsFrom — confirmations matched by course + revision + activity (F4)', () => {
  const say = (courseId: string, revision: string, at: string) => ({ activityId: 'say-1', courseId, revision, kind: 'say-picture', correct: null, independent: true, unseen: true, heard: false, at })
  it('a course-keyed confirmation counts only for the same course and revision', () => {
    const events = mottoEventsFrom([say('course-a', '1', '2026-12-14T01:00:00Z'), say('course-b', '1', '2026-12-14T01:05:00Z')], [],
      [{ childId: child, clipId: 'c1', activityId: 'say-1', courseId: 'course-b', revision: '1', at: '2026-12-14T02:00:00Z' }])
    expect(events.filter(event => event.skill === 'speak')).toHaveLength(1)
    const other = mottoEventsFrom([say('course-a', '1', '2026-12-14T01:00:00Z')], [],
      [{ childId: child, clipId: 'c1', activityId: 'say-1', courseId: 'course-b', revision: '1', at: '2026-12-14T02:00:00Z' }])
    expect(other.filter(event => event.skill === 'speak')).toHaveLength(0)
    const oldRevision = mottoEventsFrom([say('course-a', '2', '2026-12-14T01:00:00Z')], [],
      [{ childId: child, clipId: 'c1', activityId: 'say-1', courseId: 'course-a', revision: '1', at: '2026-12-14T02:00:00Z' }])
    expect(oldRevision.filter(event => event.skill === 'speak')).toHaveLength(0)
  })
  it('a legacy confirmation (no course) still matches by activity id, once', () => {
    const events = mottoEventsFrom([say('course-a', '1', '2026-12-14T01:00:00Z')], [],
      [{ childId: child, clipId: 'c1', activityId: 'say-1', at: '2026-12-14T02:00:00Z' }, { childId: child, clipId: 'c2', activityId: 'say-1', at: '2026-12-14T03:00:00Z' }])
    expect(events.filter(event => event.skill === 'speak')).toHaveLength(1)
  })
  it('writes course_id and revision with a course-keyed confirmation and rejects a half pair', async () => {
    const port = createSupabaseOutputConfirmations(fakeDb(), guardian)
    await port.confirm({ childId: child, clipId: 'clip-course', activityId: 'say-1', courseId: 'course-a', revision: '1', at: '2026-12-14T02:00:00Z' })
    expect(inserts.at(-1)?.row).toMatchObject({ course_id: 'course-a', revision: '1', activity_id: 'say-1' })
    await expect(port.confirm({ childId: child, clipId: 'clip-half', activityId: 'say-1', courseId: 'course-a', at: '2026-12-14T02:00:00Z' })).rejects.toThrow()
  })
})
