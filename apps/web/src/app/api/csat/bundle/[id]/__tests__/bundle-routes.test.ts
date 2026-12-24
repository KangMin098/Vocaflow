// apps/web/src/app/api/csat/bundle/[id]/__tests__/bundle-routes.test.ts
//
// 묶음 라우트의 정답 보호 — 노출 원장(answer_direct)이 없으면 403, 있으면 200. 스위치가 꺼지면 404 · 비로그인 401.
// 대조 장은 두 공부 문항 모두에 노출이 있어야 한다. 과제 판정은 accept 를 판정 응답에만.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 본인 RLS 원장 흉내 — exposed 에 든 문항만 answer_direct 행이 있다
const ledger = vi.hoisted(() => ({ exposed: new Set<string>(), fail: false, user: 'u1' as string | null }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: ledger.user ? { id: ledger.user } : null } }) },
    from: () => {
      const q: Record<string, string> = {}
      const chain = {
        select: () => chain,
        eq: (k: string, v: string) => ((q[k] = v), chain),
        limit: async () =>
          ledger.fail ? { data: null, error: { message: 'x' } } : { data: q.kind === 'answer_direct' && q.user_id === ledger.user && ledger.exposed.has(q.item_ref) ? [{ id: 1 }] : [], error: null },
      }
      return chain
    },
  }),
}))
vi.mock('@/lib/csat/embargo-gate', () => ({
  canRevealItem: async () => true,
  revealHeldResponse: () => new Response(JSON.stringify({ held: 'exam_embargo' }), { status: 423 }),
}))

import { GET as lectureGET } from '../lecture/route'
import { GET as revealGET } from '../reveal/route'
import { POST as taskPOST } from '../task/route'

const params = { params: Promise.resolve({ id: 'purpose-01' }) }
const reveal = (q: string) => revealGET(new Request(`http://x/api/csat/bundle/purpose-01/reveal?${q}`), params)
const lecture = (q: string) => lectureGET(new Request(`http://x/api/csat/bundle/purpose-01/lecture?${q}`), params)

describe('묶음 라우트 — 정답 보호', () => {
  beforeEach(() => {
    process.env.CSAT_BUNDLE_SAMPLES = '1'
    ledger.exposed = new Set()
    ledger.fail = false
    ledger.user = 'u1'
  })
  afterEach(() => {
    delete process.env.CSAT_BUNDLE_SAMPLES
  })

  it('스위치가 꺼지면 404 · 비로그인 401', async () => {
    delete process.env.CSAT_BUNDLE_SAMPLES
    expect((await reveal('item=2026-18')).status).toBe(404)
    process.env.CSAT_BUNDLE_SAMPLES = '1'
    ledger.user = null
    expect((await reveal('item=2026-18')).status).toBe(401)
  })

  it('문항 메모 — 노출 없으면 403(본문에 자료 없음), 있으면 200', async () => {
    const r1 = await reveal('item=2026-18')
    expect(r1.status).toBe(403)
    expect(r1.headers.get('cache-control')).toBe('no-store')
    const b1 = await r1.json()
    expect(b1.reveal).toBeUndefined()
    expect(JSON.stringify(b1)).not.toContain('lureSpots')
    expect(JSON.stringify(b1)).not.toContain('pairs')
    ledger.exposed.add('2026#18')
    const r2 = await reveal('item=2026-18')
    expect(r2.status).toBe(200)
    const b2 = await r2.json()
    expect(b2.reveal).toMatchObject({ itemId: '2026#18', evidence: [5], support: [6] })
    expect(b2.reveal.lureSpots['4']).toEqual([3, 4])
    // 변환 짝 · 오답 어긋남 짝은 노출 뒤에만
    expect(b2.reveal.pairs.answer.length).toBeGreaterThanOrEqual(2)
    expect(b2.reveal.pairs.lures['4'][0]).toMatchObject({ kind: '주체 뒤집힘' })
  })

  it('조회가 실패하면 없다고 본다(403)', async () => {
    ledger.exposed.add('2026#18')
    ledger.fail = true
    expect((await reveal('item=2026-18')).status).toBe(403)
  })

  it('묶음 밖 문항은 404', async () => {
    expect((await reveal('item=2025-18')).status).toBe(404)
  })

  it('대조 장 — 두 공부 문항 모두 노출이어야 200', async () => {
    ledger.exposed.add('2026#18')
    const r0 = await reveal('part=contrast')
    expect(r0.status).toBe(403)
    expect(JSON.stringify(await r0.json())).not.toContain('marks')
    ledger.exposed.add('M2609#18')
    const r = await reveal('part=contrast')
    expect(r.status).toBe(200)
    const b = await r.json()
    expect(b.contrast.criterion).toHaveProperty('fallback')
    expect(b.contrast.maps).toHaveLength(2)
    expect(b.contrast.contrast.marks.length).toBeGreaterThan(0)
  })

  it('강의 조각 — open 은 노출 전에도 오지만 멈춤 정답이 없다', async () => {
    const r = await lecture('item=2026-18&kind=open')
    expect(r.status).toBe(200)
    const b = await r.json()
    for (const p of b.fragment.parts) if (p.pause) expect(p.pause).not.toHaveProperty('accept')
    ledger.exposed.add('2026#18')
    const after = await (await lecture('item=2026-18&kind=open')).json()
    expect(after.fragment.parts.some((p: { pause: { accept?: unknown } | null }) => p.pause?.accept !== undefined)).toBe(true)
  })

  it('강의 조각 — transform · lure 는 노출 전 403, 뒤 200 · contrast 는 둘 다', async () => {
    expect((await lecture('item=2026-18&kind=transform')).status).toBe(403)
    expect((await lecture('item=2026-18&kind=lure&choice=4&size=long')).status).toBe(403)
    ledger.exposed.add('2026#18')
    expect((await lecture('item=2026-18&kind=transform')).status).toBe(200)
    const lure = await (await lecture('item=2026-18&kind=lure&choice=4&size=long')).json()
    expect(lure.fragment).toMatchObject({ kind: 'lure', choice: 4, size: 'long' })
    expect((await lecture('kind=contrast')).status).toBe(403)
    ledger.exposed.add('M2609#18')
    expect((await lecture('kind=contrast')).status).toBe(200)
    expect((await lecture('item=2026-18&kind=nope')).status).toBe(400)
  })

  it('과제 판정 — 보기 번호만 받고 accept · why 는 응답으로만', async () => {
    const post = (body: unknown) => taskPOST(new Request('http://x', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }), params)
    expect((await post({ pick: 9 })).status).toBe(400)
    // 보기는 화면마다 정해진 순서로 섞는다(option-order) — 자리를 못 박지 않고, 맞는 보기가 하나이며 응답의 정답 자리와 같은지 본다
    const all = await Promise.all([0, 1].map(async (pick) => ({ pick, b: await (await post({ pick })).json() })))
    const right = all.filter((x) => x.b.correct)
    expect(right).toHaveLength(1)
    expect(all.every((x) => x.b.ok === true && x.b.accept === right[0].pick)).toBe(true)
  })
})
