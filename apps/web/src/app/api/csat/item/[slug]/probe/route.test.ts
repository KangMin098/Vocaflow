// apps/web/src/app/api/csat/item/[slug]/probe/route.test.ts
//
// 오답 뒤 확인 라우트(S6) — 본인의 틀린 판단에 묶인 요청만 받는다. 확인 문항의 정답은 그 문항에 답한 응답에만,
// 힌트 글은 다시 풀어 틀린 응답에만(한 단계씩), 본 문항 정답 · 해설은 finish 응답에만 실린다.
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ProbeRow } from '@/lib/csat/cause-probe/availability'

const row = (over: Partial<ProbeRow>): ProbeRow => ({
  probe_id: '2026#34|vocab|-', item_id: '2026#34', analysis_version: 4, probe_rev: 'probe-3', kind: 'vocab', state: 'open',
  content: { stem: '낱말 뜻', options: ['가', '나', '다', '라'], target: {} }, answer: 4, target_option: null,
  review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 3 }, ...over,
})
const HINT = row({ probe_id: '2026#34|hint|-', kind: 'hint', answer: null, content: { steps: [1, 2, 3, 4].map((n) => ({ n, text: `힌트글 ${n}` })), last_step: 4 } })

const st = vi.hoisted(() => ({
  user: 'u1' as string | null,
  open: true,
  attempt: null as null | Record<string, unknown>,
  exposed: [] as unknown[],
  rows: { status: 'ok', value: [] as unknown[] } as { status: 'ok'; value: unknown[] } | { status: 'error' },
  progress: { answeredProbes: new Set<string>(), retrySteps: [] as number[], solved: false },
  saved: [] as Record<string, unknown>[],
  save: 'inserted' as string,
  rpc: [] as string[],
  exposure: { data: 9 as unknown, error: null as null | { code: string } },
}))

vi.mock('@/lib/csat/diagnosis/route-helpers', async () => {
  const { NextResponse } = await import('next/server')
  const table = (name: string) => {
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'limit', 'in']) q[m] = () => q
    q.maybeSingle = async () => ({ data: name === 'learning_task_attempts' ? st.attempt : null, error: null })
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: name === 'learning_exposures' ? st.exposed : [], error: null }).then(ok)
    return q
  }
  return {
    readJson: async (req: Request) => req.json().catch(() => null),
    learnerContext: async () => {
      if (!st.user) return NextResponse.json({ error: '로그인이 필요해요' }, { status: 401 })
      return { userId: st.user, email: null, synthetic: true, db: { from: table, rpc: async (name: string, a: Record<string, unknown>) => { st.rpc.push(`${name}:${a.p_client_exposure_id}`); return st.exposure } } }
    },
  }
})
vi.mock('@/lib/csat/embargo-gate', () => ({
  canRevealItem: async () => st.open,
  revealHeldResponse: () => new Response(JSON.stringify({ held: 'exam_embargo' }), { status: 423, headers: { 'cache-control': 'no-store' } }),
}))
vi.mock('@/lib/csat/learner', () => ({ loadCsatItemExplain: async (id: string) => ({ item: { id, analysis_version: 4, type_id: 'R-BLANK', answer: 3, answer_unknown: false }, error: null, held: false }) }))
vi.mock('@/lib/csat/judgment-reveal', () => ({ loadTheaterAnswer: async () => ({ reveal: { analysisVersion: 4, gate: { answer: 3, evidence: [6] }, blocks: [], v3Pairs: [] }, siblings: [] }) }))
vi.mock('@/lib/csat/attempts/answer-server', () => ({ mainDistractorOf: async () => 5, loadApplyCandidate: async () => null }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/knowledge/practice-writer', () => ({ stableUuid: (a: string, b: string) => `${a}/${b}` }))
vi.mock('@/lib/csat/cause-probe/server', async (orig) => ({
  ...(await orig<typeof import('@/lib/csat/cause-probe/server')>()),
  loadProbeRows: async () => st.rows,
  loadProgress: async () => ({ status: 'ok', value: st.progress }),
  saveCauseAttempt: async (_db: unknown, w: Record<string, unknown>) => { st.saved.push(w); return st.save },
}))

import { POST } from './route'

const M = '11111111-1111-4111-8111-111111111111'
const body = (over: Record<string, unknown> = {}) => ({ analysisVersion: 4, sessionId: 'device-session-1', answerMutation: M, ...over })
const post = (b: unknown, slug = '2026-34') => POST(new Request('http://x/api', { method: 'POST', body: JSON.stringify(b) }), { params: Promise.resolve({ slug }) })
const wrongAttempt = (over: Record<string, unknown> = {}) => ({ item_ref: '2026#34', task_key: 'item-answer', phase: 'practice', is_correct: false, response: { choice: 2, evidenceSentence: 6, evidenceMatch: true, dxSession: null, confidence: 'guess', takenAt: '2026-11-15T01:00:00.000Z' }, ...over })

beforeEach(() => {
  Object.assign(st, { user: 'u1', open: true, attempt: wrongAttempt(), exposed: [], rows: { status: 'ok', value: [row({}), row({ probe_id: '2026#34|contrast|2', kind: 'contrast', target_option: 2, answer: 1 }), HINT] }, progress: { answeredProbes: new Set(), retrySteps: [], solved: false }, saved: [], save: 'inserted', rpc: [], exposure: { data: 9, error: null } })
})

describe('POST /api/csat/item/[slug]/probe', () => {
  it('확인 문항 — 서버가 채점해 cause-probe 로 남기고, 그 문항의 정답 번호만 돌려준다', async () => {
    const res = await post(body({ action: 'mini', probeId: '2026#34|vocab|-', choice: 1, sec: 12 }))
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const j = await res.json()
    expect(j).toEqual({ ok: true, correct: false, answer: 4 })
    expect(st.saved[0]).toMatchObject({
      taskKey: 'cause-probe', unit: '2026#34|vocab|-', isCorrect: false, itemId: '2026#34', sec: 12, synthetic: true,
      response: { probe_id: '2026#34|vocab|-', kind: 'vocab', choice: 1, probeRev: 'probe-3', wrongChoice: 2, answerMutation: M, dxSession: null, confidence: 'guess', sourceTakenAt: '2026-11-15T01:00:00.000Z' },
    })
    const r = st.saved[0].response as Record<string, unknown>
    expect(typeof r.takenAt).toBe('string')
    expect(r.enteredAt).toBe(r.takenAt)
  })

  it('다시 풀기 — 단계는 서버가 세고, 틀리면 다음 힌트 하나만 · 맞히면 힌트 없이 끝', async () => {
    const first = await (await post(body({ action: 'retry', choice: 5 }))).json()
    expect(first).toEqual({ ok: true, correct: false, step: 1, done: false, nextHint: { n: 2, text: '힌트글 2' } })
    expect(st.saved[0]).toMatchObject({ taskKey: 'cause-retry', unit: 'step-1', isCorrect: false, response: { step: 1, choice: 5, lastStep: 4, wrongChoice: 2 } })
    expect(JSON.stringify(first)).not.toMatch(/힌트글 [134]/)
    st.progress.retrySteps = [1, 2]
    const hit = await (await post(body({ action: 'retry', choice: 3 }))).json()
    expect(hit).toEqual({ ok: true, correct: true, step: 3, done: true, nextHint: null })
    st.progress.retrySteps = [1, 2, 3]
    const last = await (await post(body({ action: 'retry', choice: 1 }))).json()
    expect(last).toEqual({ ok: true, correct: false, step: 4, done: true, nextHint: null })
    // 맞힌 뒤 · 단계를 다 쓴 뒤에는 받지 않는다
    st.progress = { answeredProbes: new Set(), retrySteps: [1, 2, 3, 4], solved: false }
    expect((await post(body({ action: 'retry', choice: 3 }))).status).toBe(409)
    st.progress = { answeredProbes: new Set(), retrySteps: [1], solved: true }
    expect((await post(body({ action: 'retry', choice: 3 }))).status).toBe(409)
  })

  it('끝내기 · 건너뛰기 — 이때 처음 노출 원장을 쓰고 정답 자료를 준다(판단 제출과 같은 원장 번호)', async () => {
    const res = await post(body({ action: 'finish' }))
    expect(res.status).toBe(200)
    const j = await res.json()
    expect(j).toMatchObject({ ok: true, stored: true, isCorrect: false, choice: 2, evidenceSentence: 6, evidenceMatch: true, mainDistractor: 5 })
    expect(j.reveal.gate.answer).toBe(3)
    expect(st.rpc).toEqual([`learning_exposure_record:${M}/item-answer-exposure`])
    expect(st.saved).toHaveLength(0) // 건너뛰면 확인 기록이 없다
    st.exposure = { data: null, error: { code: 'XX000' } }
    const fail = await post(body({ action: 'finish' }))
    expect(fail.status).toBe(503)
    expect((await fail.json()).reveal).toBeUndefined()
  })

  it('불가 — 열린 행이 없는 문항 · 내 오답을 겨냥하지 않은 대조 · 닫힌 종류 · 없는 확인 문항은 404 이고 정답을 싣지 않는다', async () => {
    for (const [rows, probeId] of [
      [[], '2026#34|vocab|-'],
      [[row({ analysis_version: 3 })], '2026#34|vocab|-'],
      [[row({ probe_id: '2026#34|contrast|5', kind: 'contrast', target_option: 5 })], '2026#34|contrast|5'],
      [[row({ probe_id: '2026#34|evidence|-', kind: 'evidence' })], '2026#34|evidence|-'],
      [[row({})], '2026#34|sentence|-'],
    ] as const) {
      st.rows = { status: 'ok', value: [...rows] }
      const res = await post(body({ action: 'mini', probeId, choice: 1 }))
      expect(res.status).toBe(404)
      expect(JSON.stringify(await res.json())).not.toMatch(/"answer"/)
    }
    st.rows = { status: 'ok', value: [row({})] } // 힌트 행이 없으면 다시 풀기도 없다
    expect((await post(body({ action: 'retry', choice: 3 }))).status).toBe(404)
    expect(st.saved).toHaveLength(0)
  })

  it('본인의 틀린 처음 판단이 아니면 받지 않는다 — 없는 판단 404 · 맞힌 판단 409 · 다른 문항 404', async () => {
    st.attempt = null
    expect((await post(body({ action: 'mini', probeId: '2026#34|vocab|-', choice: 4 }))).status).toBe(404)
    st.attempt = wrongAttempt({ is_correct: true })
    expect((await post(body({ action: 'finish' }))).status).toBe(409)
    st.attempt = wrongAttempt({ item_ref: '2025#31' })
    expect((await post(body({ action: 'finish' }))).status).toBe(404)
    st.attempt = wrongAttempt({ phase: 'transfer' })
    expect((await post(body({ action: 'retry', choice: 3 }))).status).toBe(404)
    expect(st.rpc).toHaveLength(0)
  })

  it('이미 정답을 받은 문항은 확인 문항 · 다시 풀기를 받지 않는다(409 revealed) · 저장 실패는 503 이고 채점 결과가 없다', async () => {
    st.exposed = [{ id: 1 }]
    const a = await post(body({ action: 'mini', probeId: '2026#34|vocab|-', choice: 4 }))
    expect(a.status).toBe(409)
    expect((await a.json()).code).toBe('revealed')
    expect((await post(body({ action: 'retry', choice: 3 }))).status).toBe(409)
    st.exposed = []
    st.save = 'error'
    const b = await post(body({ action: 'mini', probeId: '2026#34|vocab|-', choice: 4 }))
    expect(b.status).toBe(503)
    expect(JSON.stringify(await b.json())).not.toMatch(/"answer"|"correct"/)
  })

  it('비로그인 401 · 보류 423 · 판본 다름 409 · 형식 오류 400', async () => {
    expect((await post(body({ action: 'mini', choice: 1 }), 'bad slug')).status).toBe(404)
    expect((await post(body({ action: 'peek' }))).status).toBe(400)
    expect((await post(body({ action: 'retry' }))).status).toBe(400)
    expect((await post(body({ action: 'mini', probeId: '2026#34|vocab|-', choice: 5 }))).status).toBe(400) // 보기는 넷
    expect((await post(body({ action: 'finish', analysisVersion: 3 }))).status).toBe(409)
    st.open = false
    expect((await post(body({ action: 'finish' }))).status).toBe(423)
    st.user = null
    expect((await post(body({ action: 'finish' }))).status).toBe(401)
  })
})
