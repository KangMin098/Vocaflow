// apps/web/src/app/everyen/play/hub-state/route.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const guardianId = '30000000-0000-4000-8000-000000000003'
const childId = '10000000-0000-4000-8000-000000000001'
const db = vi.hoisted(() => ({ row: null as null | { state: Record<string, string>; revision: number }, inserts: [] as unknown[], updates: [] as unknown[], failInsert: null as null | { code: string } }))
const owned = vi.hoisted(() => ({ ok: true, signedIn: true }))

function table() {
  const filters: Record<string, unknown> = {}
  const chain = {
    select: () => chain,
    eq: (column: string, value: unknown) => { filters[column] = value; return chain },
    maybeSingle: async () => ({ data: db.row, error: null }),
    insert: async (value: { state: Record<string, string>; revision: number }) => {
      db.inserts.push(value)
      if (db.failInsert) return { error: db.failInsert }
      db.row = { state: value.state, revision: 1 }; return { error: null }
    },
    update: (value: { state: Record<string, string>; revision: number }) => {
      const run = {
        eq: (column: string, v: unknown) => { filters[column] = v; return run },
        select: async () => {
          db.updates.push(value)
          if (!db.row || db.row.revision !== filters.revision) return { data: [], error: null }
          db.row = { state: value.state, revision: value.revision }; return { data: [{ revision: value.revision }], error: null }
        },
      }
      return run
    },
  }
  return chain
}

vi.mock('server-only', () => ({}))
vi.mock('@/app/kids/_data/profiles', () => ({
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  guardianClient: async () => { if (!owned.signedIn) throw new Error('login'); return { db: { from: () => table() }, guardianId } },
  ownedChild: async () => { if (!owned.ok) throw new Error('not yours') },
}))
vi.mock('@/lib/play-api/bearer', () => ({ withPlayBearer: (_request: Request, handler: (bearer: boolean) => Promise<Response>) => handler(false) }))
vi.mock('@/lib/play-api/handler', () => ({ preflight: () => new Response(null, { status: 204 }) }))

import * as route from './route'
const origin = 'http://localhost:3000', url = `${origin}/everyen/play/hub-state`
const put = (body: unknown, extra: Record<string, string> = {}) => route.PUT(new Request(url, { method: 'PUT', headers: { origin, 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) }))

describe('Play hub state route', () => {
  beforeEach(() => { db.row = null; db.inserts = []; db.updates = []; db.failInsert = null; owned.ok = true; owned.signedIn = true })

  it('reads an empty state as revision 0 without caching', async () => {
    const response = await route.GET(new Request(`${url}?childId=${childId}`))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(await response.json()).toEqual({ state: {}, revision: 0 })
  })
  it('creates the first row, then advances by one revision', async () => {
    expect(await (await put({ childId, expectedRevision: 0, state: { 'everyen-play-paid:*': '{"hat":160}' } })).json()).toEqual({ revision: 1 })
    expect(db.inserts[0]).toMatchObject({ child_id: childId, guardian_id: guardianId, revision: 1 })
    expect(await (await put({ childId, expectedRevision: 1, state: { 'everyen-play-paid:*': '{"hat":160,"cake":20}' } })).json()).toEqual({ revision: 2 })
  })
  it('returns 409 with the server state when another pad wrote first', async () => {
    db.row = { state: { 'everyen-play-companion:*': 'kiko' }, revision: 3 }
    const response = await put({ childId, expectedRevision: 2, state: {} })
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ conflict: true, state: { 'everyen-play-companion:*': 'kiko' }, revision: 3 })
  })
  it('treats a racing first insert as a conflict', async () => {
    db.failInsert = { code: '23505' }; db.row = { state: {}, revision: 1 }
    expect((await put({ childId, expectedRevision: 0, state: {} })).status).toBe(409)
  })
  it('refuses other guardians\' children and signed-out requests', async () => {
    owned.ok = false
    expect((await route.GET(new Request(`${url}?childId=${childId}`))).status).toBe(403)
    expect((await put({ childId, expectedRevision: 0, state: {} })).status).toBe(403)
    owned.ok = true; owned.signedIn = false
    expect((await put({ childId, expectedRevision: 0, state: {} })).status).toBe(401)
    expect(db.inserts).toHaveLength(0)
  })
  it.each([null, [], { childId: 'x', expectedRevision: 0, state: {} }, { childId, expectedRevision: -1, state: {} }, { childId, expectedRevision: 1.5, state: {} }, { childId, expectedRevision: 0, state: { 'bad-key': 'x' } }, { childId, expectedRevision: 0, state: { 'everyen-play-paid:*': 5 } }])('rejects malformed body %#', async body => {
    expect((await put(body)).status).toBe(400)
    expect(db.inserts).toHaveLength(0)
  })
  it('rejects cross-site writes and non-JSON', async () => {
    expect((await put({ childId, expectedRevision: 0, state: {} }, { origin: 'https://elsewhere.test' })).status).toBe(403)
    expect((await put({ childId, expectedRevision: 0, state: {} }, { 'content-type': 'text/plain' })).status).toBe(415)
  })
  it('answers an over-limit but well-formed state with 413 and the measured size, without writing', async () => {
    const state = { 'everyen-play-home:*': 'x'.repeat(60_000), 'everyen-play-museum:*': 'y'.repeat(40_000) }
    const response = await put({ childId, expectedRevision: 0, state })
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ tooLarge: true, limit: 90_000, size: 100_000 + 'everyen-play-home:*'.length + 'everyen-play-museum:*'.length })
    expect(db.inserts).toHaveLength(0)
    // 모양이 틀린 큰 상태는 여전히 400(고장)이다
    expect((await put({ childId, expectedRevision: 0, state: { 'bad-key': 'x'.repeat(95_000) } })).status).toBe(400)
  })
  it('accepts a Korean state under the character limit even when its UTF-8 body is far larger than 128 KiB', async () => {
    const state = { 'everyen-play-home:*': JSON.stringify({ note: '한'.repeat(60_000) }) }
    expect(new TextEncoder().encode(JSON.stringify({ childId, expectedRevision: 0, state })).length).toBeGreaterThan(131_072)
    expect((await put({ childId, expectedRevision: 0, state })).status).toBe(200)
    expect(db.inserts).toHaveLength(1)
  })
  it('still checks ownership before writing a valid state', async () => {
    owned.ok = false
    expect((await put({ childId, expectedRevision: 0, state: { 'everyen-play-paid:*': '{}' } })).status).toBe(403)
    expect(db.inserts).toHaveLength(0)
  })
  it('rejects bad GET queries', async () => {
    expect((await route.GET(new Request(`${url}?childId=nope`))).status).toBe(400)
    expect((await route.GET(new Request(`${url}?childId=${childId}&x=1`))).status).toBe(400)
  })
})
