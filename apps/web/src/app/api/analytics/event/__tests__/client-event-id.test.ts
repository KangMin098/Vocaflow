// apps/web/src/app/api/analytics/event/__tests__/client-event-id.test.ts
// @vitest-environment node
// 수신구 멱등 키 — uuid 만 upsert(onConflict client_event_id · ignoreDuplicates)로, 아니면 키 없이 insert.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const seen = new Set<string>()
  const rows: unknown[] = []
  return {
    seen,
    rows,
    insert: vi.fn(async (row: unknown) => {
      rows.push(row)
      return { error: null }
    }),
    // UNIQUE(client_event_id) + ON CONFLICT DO NOTHING 흉내
    upsert: vi.fn<[{ client_event_id: string }, unknown], Promise<{ error: null }>>(async (row) => {
      if (!seen.has(row.client_event_id)) {
        seen.add(row.client_event_id)
        rows.push(row)
      }
      return { error: null }
    }),
  }
})
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => ({ insert: h.insert, upsert: h.upsert }) }) }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }))

import { POST } from '../route'
import { parseClientEventId } from '@/lib/analytics/client-event-id'

let ip = 0
const send = (body: unknown) =>
  POST(
    new Request('http://x/api/analytics/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.1.0.${++ip}` },
      body: JSON.stringify(body),
    }),
  )
const ID = '3f2b8c1e-9a4d-4c7b-8e21-0a1b2c3d4e5f'

beforeEach(() => {
  h.insert.mockClear()
  h.upsert.mockClear()
  h.seen.clear()
  h.rows.length = 0
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:9'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only'
})

describe('parseClientEventId', () => {
  it('uuid 만 받고 소문자로', () => {
    expect(parseClientEventId(ID.toUpperCase())).toBe(ID)
    for (const v of [undefined, null, 1, '', 'abc', `${ID}x`, ID.replace(/-/g, ''), "x' or 1=1"]) {
      expect(parseClientEventId(v)).toBeNull()
    }
  })
})

describe('수신구 멱등', () => {
  it('uuid 가 있으면 upsert(onConflict client_event_id · ignoreDuplicates)', async () => {
    const r = await send({ name: 'fit_sheet_opened', props: { words: 3 }, id: ID })
    expect(r.status).toBe(204)
    expect(h.insert).not.toHaveBeenCalled()
    expect(h.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ client_event_id: ID, event: 'fit_sheet_opened' }),
      { onConflict: 'client_event_id', ignoreDuplicates: true },
    )
  })
  it('같은 id 두 번(beacon+fetch) → 한 행', async () => {
    await send({ name: 'fit_sheet_opened', props: { words: 3 }, id: ID })
    await send({ name: 'fit_sheet_opened', props: { words: 3 }, id: ID })
    expect(h.upsert).toHaveBeenCalledTimes(2)
    expect(h.rows).toHaveLength(1)
  })
  it('형식이 틀린 id 는 키 없이 insert(계측은 잃지 않는다)', async () => {
    await send({ name: 'fit_sheet_opened', props: { words: 3 }, id: 'not-a-uuid' })
    expect(h.upsert).not.toHaveBeenCalled()
    expect(h.insert).toHaveBeenCalledTimes(1)
    expect(h.insert.mock.calls[0]![0]).not.toHaveProperty('client_event_id')
  })
})
