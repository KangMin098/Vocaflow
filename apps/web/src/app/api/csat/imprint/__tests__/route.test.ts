// apps/web/src/app/api/csat/imprint/__tests__/route.test.ts
// 각인판 읽기 경로(seq 12 A4) — 로그인 본인만 · ② 는 유형 id 만 · 한 줄은 채운 유형 하나만(아니면 403).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  user: { id: 'u1' } as { id: string } | null,
  record: null as unknown,
  answers: { status: 'ok', answers: [] } as unknown,
  held: [] as string[],
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: h.user } }) } }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: h.record === null ? null : { record: h.record }, error: null }) }
      return q
    },
  }),
}))
vi.mock('@/lib/csat/attempts/item-answer', () => ({ loadItemAnswers: async () => h.answers }))
vi.mock('@/lib/csat/embargo-gate', () => ({ embargoedItemIds: async (ids: string[]) => new Set(ids.filter((x) => h.held.includes(x))) }))
vi.mock('@/lib/csat/rail-data', () => ({ itemTypeMap: async () => ({ '2026#31': 'R-BLANK', '2026#36': 'R-ORDER' }) }))

import { TAKEAWAYS } from '@/lib/csat/takeaway'

import { GET } from '../route'

const get = (q = '') => GET(new Request(`http://x/api/csat/imprint${q}`))
const base = { version: 1, seed: 1, onboarded: true, predictions: [], queue: [], completed: [] }

beforeEach(() => {
  h.user = { id: 'u1' }
  h.held = []
  h.record = { ...base, formulas: [{ tag: 'a', text: 'x', type: 'R-BLANK', sources: ['2026#31'], from: 'theater', cases: { '2026#31': 'c' } }] }
  h.answers = { status: 'ok', answers: [
    { itemRef: '2026#31', phase: 'transfer', isCorrect: true },
    { itemRef: '2026#36', phase: 'transfer', isCorrect: false },
  ] }
})

describe('/api/csat/imprint', () => {
  it('로그인 없으면 401', async () => {
    h.user = null
    expect((await get()).status).toBe(401)
    expect((await get('?type=R-BLANK')).status).toBe(401)
  })
  it('② — 전이 독립 첫 시도를 맞힌 유형 id 만(문항 id 는 싣지 않는다)', async () => {
    const res = await get()
    const j = await res.json()
    expect(j.transfer).toEqual(['R-BLANK'])
    expect(j.recallable).toContain('R-BLANK')
    expect(JSON.stringify(j)).not.toContain('2026#')
  })
  it('정답 공개를 보류한 시험의 문항은 막대 ② 에 세지 않는다', async () => {
    h.held = ['2026#31']
    expect((await (await get()).json()).transfer).toEqual([])
  })
  it('채운 유형은 한 줄 하나를 준다', async () => {
    const j = await (await get('?type=R-BLANK')).json()
    expect(j.takeaway.line).toBe(TAKEAWAYS['R-BLANK'].line)
    expect(j.takeaway.fill.holes).toEqual(TAKEAWAYS['R-BLANK'].fill!.holes)
  })
  it('채우지 않은 유형 · 기록 없음은 403 · 한 줄 글자 없음', async () => {
    const res = await get('?type=R-ORDER')
    expect(res.status).toBe(403)
    expect(await res.text()).not.toContain(TAKEAWAYS['R-ORDER'].core)
    h.record = null
    expect((await get('?type=R-BLANK')).status).toBe(403)
  })
  it('각인 기록만 있어도 채운 것으로 본다 · 없는 유형은 404', async () => {
    h.record = { ...base, formulas: [], imprint: { 'R-ORDER': { fills: 1, lastAt: '2026-12-20T00:00:00.000Z', due: '2026-12-23T00:00:00.000Z' } } }
    expect((await get('?type=R-ORDER')).status).toBe(200)
    expect((await get('?type=NOPE')).status).toBe(404)
    expect((await get('?type=__proto__')).status).toBe(404)
  })
})
