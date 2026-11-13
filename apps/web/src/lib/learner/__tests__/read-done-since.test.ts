// apps/web/src/lib/learner/__tests__/read-done-since.test.ts
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('server-only', () => ({}))
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(f: T) => f }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

import { readDoneSince } from '../today-status-query'

type Call = { table: string; filters: Array<[string, string, unknown]> }

function fakeClient(rows: Record<string, unknown[]>) {
  const calls: Call[] = []
  const client = {
    from(table: string) {
      const call: Call = { table, filters: [] }
      calls.push(call)
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => (call.filters.push(['eq', c, v]), q),
        in: (c: string, v: unknown) => (call.filters.push(['in', c, v]), q),
        gte: (c: string, v: unknown) => (call.filters.push(['gte', c, v]), q),
        limit: async () => ({ data: rows[table] ?? [], error: null }),
      }
      return q
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

const SINCE = '2026-11-12T15:00:00.000Z'

describe('readDoneSince — 오늘 읽었는가', () => {
  it('오늘 시작한 읽기 세션이 있으면 읽음', async () => {
    const { client, calls } = fakeClient({ reading_sessions: [{ id: 'r' }] })
    expect(await readDoneSince(client, 'u', SINCE)).toBe(true)
    expect(calls.map((c) => c.table)).toEqual(['reading_sessions'])
  })

  it('세션이 pending(started_at 없음)뿐이어도 오늘 「이 장 완료」한 장이 있으면 읽음', async () => {
    const { client, calls } = fakeClient({ reading_sessions: [], texts: [{ id: 't' }] })
    expect(await readDoneSince(client, 'u', SINCE)).toBe(true)
    expect(calls[1]).toEqual({
      table: 'texts',
      filters: [
        ['eq', 'user_id', 'u'],
        ['in', 'status', ['completed', 'conquered']],
        ['gte', 'updated_at', SINCE],
      ],
    })
  })

  it('둘 다 없으면 아직 읽지 않음', async () => {
    const { client } = fakeClient({})
    expect(await readDoneSince(client, 'u', SINCE)).toBe(false)
  })
})
