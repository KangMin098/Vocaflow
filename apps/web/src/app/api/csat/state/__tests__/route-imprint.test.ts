// apps/web/src/app/api/csat/state/__tests__/route-imprint.test.ts
// 각인판(seq 12 A4) — state 문서의 `imprint` 칸: 꼴이 맞으면 받아 서버 사본과 유형 단위로 합치고, 꼴이 틀리면 400.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  writes: [] as Record<string, unknown>[],
  stored: null as unknown,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: { record: h.stored, updated_at: '2026-12-20T00:00:00.000Z' }, error: null }),
        update: (patch: Record<string, unknown>) => {
          h.writes.push(patch)
          const u = { eq: () => u, is: () => u, select: async () => ({ data: [{ user_id: 'u1' }], error: null }) }
          return u
        },
        insert: async (row: Record<string, unknown>) => { h.writes.push(row); return { error: null } },
      }
      return q
    },
    rpc: async () => ({ data: [], error: null }),
  }),
}))

import { PUT } from '../route'

const base = { version: 1, seed: 1, onboarded: true, predictions: [], formulas: [], queue: [], completed: [] }
const put = (record: unknown) => PUT(new Request('http://x/api/csat/state', { method: 'PUT', body: JSON.stringify({ owner: 'u1', record }) }))

beforeEach(() => {
  h.writes = []
  h.stored = { ...base, updatedAt: 1, imprint: { 'R-ORDER': { fills: 1, lastAt: '2026-12-20T00:00:00.000Z', due: '2026-12-23T00:00:00.000Z' } } }
})

describe('/api/csat/state — imprint 칸', () => {
  it('꼴이 맞으면 받아 유형 단위로 합친다(서버에만 있던 유형도 남는다)', async () => {
    const res = await put({ ...base, updatedAt: 2, imprint: { 'R-BLANK': { fills: 2, lastAt: '2026-12-22T00:00:00.000Z', due: '2026-12-29T00:00:00.000Z' } } })
    expect(res.status).toBe(200)
    const rec = h.writes[0].record as { imprint: Record<string, { fills: number }> }
    expect(Object.keys(rec.imprint).sort()).toEqual(['R-BLANK', 'R-ORDER'])
    expect(rec.imprint['R-BLANK'].fills).toBe(2)
  })
  it.each([
    ['배열', []],
    ['음수 횟수', { 'R-BLANK': { fills: -1, lastAt: '2026-12-22T00:00:00.000Z', due: '2026-12-29T00:00:00.000Z' } }],
    ['날짜 아님', { 'R-BLANK': { fills: 1, lastAt: 'soon', due: '2026-12-29T00:00:00.000Z' } }],
    ['글자가 실린 칸', { 'R-BLANK': 'line text' }],
  ])('꼴이 틀리면(%s) 400 · 쓰지 않는다', async (_, imprint) => {
    const res = await put({ ...base, imprint })
    expect(res.status).toBe(400)
    expect(h.writes).toHaveLength(0)
  })
  it('imprint 가 없는 옛 기록은 그대로 받는다', async () => {
    expect((await put(base)).status).toBe(200)
  })
})
