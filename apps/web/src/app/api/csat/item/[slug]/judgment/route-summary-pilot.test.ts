// apps/web/src/app/api/csat/item/[slug]/judgment/route-summary-pilot.test.ts
//
// U02-SUMMARY-EXACT-PILOT-20261101 — 명시적 해설 요청(POST) 경로. 실제 route → 실제 bound-item loader → 실제 loadJudgmentReveal 을 태우고,
// 바깥 경계만 대역이다(선언): 인증 learnerContext · 노출 원장 RPC learning_exposure_record · Reveal Gate canRevealItem ·
// 극장 자료 loadCsatItemExplain/loadTheaterAnswer · service-role 클라이언트(실 입력 스냅숏을 돌려주는 읽기 대역). 실제 Auth · DB · 쓰기 없음.
// 현재 판본: 원장 기록 뒤에만 공개 자료 = 수용된 해설(r-summary.reveal.json)과 같음. 정답 2→3(분석 옛 v3)이면 원장 기록 전 409 · 정답 값 없음.
import { beforeEach, describe, expect, it, vi } from 'vitest'

import pilotInput from '@/lib/csat/judgment/fixtures/r-summary-pilot.input.json'
import accepted from '@/lib/csat/judgment/fixtures/r-summary.reveal.json'

vi.mock('server-only', () => ({}))
type Input = { item: Record<string, unknown> & { id: string }; units: Record<string, unknown>; inputHash: string; analyses: Array<Record<string, unknown>> }
const st = vi.hoisted(() => ({ calls: [] as string[], item: {} as Record<string, unknown> }))

vi.mock('@/lib/csat/lecture/store', () => ({ lectureMeta: () => null }))
vi.mock('@/lib/csat/diagnosis/route-helpers', () => {
  return {
    readJson: async (req: Request) => req.json().catch(() => null),
    learnerContext: async () => ({
      userId: 'u-double',
      email: 'learner@example.com',
      synthetic: true,
      db: {
        rpc: async (name: string, args: Record<string, unknown>) => {
          st.calls.push(`ledger:${name}:${args.p_kind}:${args.p_item_ref}:${args.p_analysis_version}`)
          return { data: 91, error: null }
        },
      },
    }),
  }
})
vi.mock('@/lib/csat/embargo-gate', () => ({
  canRevealItem: async () => true,
  revealHeldResponse: () => new Response('{}', { status: 423 }),
}))
vi.mock('@/lib/csat/learner', () => ({
  loadCsatItemExplain: async (id: string) => ({ item: { id, analysis_version: 3, type_id: 'R-SUMMARY' }, error: null, held: false }),
}))
vi.mock('@/lib/csat/judgment-reveal', () => ({ loadTheaterAnswer: async () => ({ reveal: { analysisVersion: 3, blocks: [] } }) }))
vi.mock('@/lib/supabase/admin', async () => {
  const fx = (await import('@/lib/csat/judgment/fixtures/r-summary-pilot.input.json')).default as unknown as Input
  const q = (t: string, data: () => unknown) => {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'limit']) chain[k] = () => chain
    chain.then = (ok: (v: unknown) => unknown) => {
      st.calls.push(`read:${t}`)
      return Promise.resolve({ data: data(), error: null }).then(ok)
    }
    return chain
  }
  const db = {
    from: (t: string) => q(t, () => (t === 'csat_items' ? [st.item] : t === 'csat_item_units' ? [fx.units] : fx.analyses)),
    rpc: async (fn: string) => (fn.startsWith('csat_ec_') ? { data: [], error: null } : fn === 'csat_current_units_many' ? { data: [fx.units], error: null } : { data: fx.inputHash, error: null }),
  }
  return { createAdminClient: () => db }
})

import { leakedAnswerKeys } from '@/lib/csat/judgment/evidence'
import { POST } from './route'

const real = pilotInput as unknown as Input
const call = () =>
  POST(
    new Request('http://x/api/csat/item/H1906G1-40/judgment', {
      method: 'POST',
      body: JSON.stringify({ analysisVersion: 3, clientExposureId: '0b0c8f0e-1b2a-4c3d-8e9f-0a1b2c3d4e5f', source: 'judgment_scene' }),
    }),
    { params: Promise.resolve({ slug: 'H1906G1-40' }) },
  )

beforeEach(() => {
  st.calls = []
  st.item = { ...real.item }
})

describe('판단 라우트 — R-SUMMARY 파일럿 명시 해설', () => {
  it('현재 판본: 원장 기록 뒤 공개 자료 = 수용된 해설(정답 2 · 10 단위 판본 · 5 선지 분석)', async () => {
    const res = await call()
    expect(res.status).toBe(200)
    const j = (await res.json()) as { ok: boolean; judgment: Record<string, unknown> }
    expect(j.ok).toBe(true)
    const ledgerAt = st.calls.findIndex((c) => c.startsWith('ledger:learning_exposure_record:answer_direct:H1906G1#40:3'))
    expect(ledgerAt).toBeGreaterThan(-1)
    // 공개 자료(정답 열 · 해설 컬럼)는 원장 기록 뒤에만 읽는다
    const firstAnalysisAfter = st.calls.findIndex((c, i) => i > ledgerAt && c === 'read:csat_item_analyses')
    expect(firstAnalysisAfter).toBeGreaterThan(ledgerAt)
    expect(j.judgment).toEqual((accepted as unknown as { reveal: unknown[] }).reveal[0])
  })
  it('정답만 2→3(answers [3]) · 분석 옛 v3 → 원장 기록 전 409 · 본문에 정답 · 해설 없음', async () => {
    st.item = { ...real.item, answer: 3, answers: [3] }
    const res = await call()
    expect(res.status).toBe(409)
    expect(st.calls.some((c) => c.startsWith('ledger:'))).toBe(false)
    const text = await res.text()
    expect(leakedAnswerKeys(JSON.parse(text))).toEqual([])
    expect(text).not.toMatch(/"judgment"|"reveal"|why_correct|answer/)
  })
  it('어긋난 옛 행(answer 2 · answers [3]) → 원장 기록 전 409', async () => {
    st.item = { ...real.item, answer: 2, answers: [3] }
    expect((await call()).status).toBe(409)
    expect(st.calls.some((c) => c.startsWith('ledger:'))).toBe(false)
  })
})
