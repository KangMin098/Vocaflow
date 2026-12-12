// apps/web/src/app/api/csat/item/[slug]/answer/route.test.ts
//
// 「판단 먼저」 제출 라우트 — 시도 저장 · 노출 원장이 성공해야만 정답 자료를 돌려준다(fail-closed).
// 인증 · 보류 · 판본 결속 · 재전송 멱등 · 타인 dx 차단 · 이미 본 문항은 저장하지 않음 · 재확인은 예정 시각 뒤에만.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ItemAnswer } from '@/lib/csat/attempts/item-answer'

const NOW = new Date('2026-11-14T03:00:00Z')
const st = vi.hoisted(() => ({
  user: 'u1' as string | null,
  open: [true, true] as boolean[],
  version: 4 as number | null,
  answer: 3 as number | null,
  type: 'R-BLANK' as string | null,
  existing: { status: 'ok', value: null } as { status: 'ok'; value: null | { itemRef: string | null; phase: string } } | { status: 'error' },
  seen: { status: 'ok', value: false } as { status: 'ok'; value: boolean } | { status: 'error' },
  dx: { status: 'ok', value: 2 } as { status: 'ok'; value: number | null } | { status: 'error' },
  save: 'inserted' as string,
  saved: [] as Record<string, unknown>[],
  exposure: { data: 9 as unknown, error: null as null | { code: string } },
  answers: { status: 'ok', answers: [] as unknown[] } as { status: 'ok'; answers: unknown[] } | { status: 'error' },
  calls: [] as string[],
  probeRows: { status: 'ok', value: [] } as { status: 'ok'; value: unknown[] } | { status: 'error' },
  examAt: '2026-11-10T03:00:00.000Z' as string | null,
  examConf: 'guess' as string | null,
}))

vi.mock('@/lib/csat/diagnosis/route-helpers', async () => {
  const { NextResponse } = await import('next/server')
  return {
    readJson: async (req: Request) => req.json().catch(() => null),
    learnerContext: async () => {
      if (!st.user) return NextResponse.json({ error: '로그인이 필요해요' }, { status: 401 })
      return {
        userId: st.user, email: null, synthetic: true,
        db: { rpc: async (name: string, args: Record<string, unknown>) => { st.calls.push(`rpc:${name}:${args.p_kind}:${args.p_source}:${args.p_item_ref}`); return st.exposure } },
      }
    },
  }
})
vi.mock('@/lib/csat/embargo-gate', () => ({
  canRevealItem: async () => { st.calls.push('gate'); return st.open.length > 1 ? st.open.shift() : st.open[0] },
  revealHeldResponse: () => new Response(JSON.stringify({ held: 'exam_embargo' }), { status: 423, headers: { 'cache-control': 'no-store' } }),
}))
vi.mock('@/lib/csat/learner', () => ({
  loadCsatItemExplain: async (id: string) => ({ item: { id, analysis_version: st.version, type_id: st.type, answer: st.answer, answer_unknown: false }, error: null, held: false }),
}))
vi.mock('@/lib/csat/judgment-reveal', () => ({
  loadTheaterAnswer: async () => ({ reveal: { analysisVersion: st.version, gate: { answer: st.answer, evidence: [6], selection: null, transform_note: null }, blocks: [{ key: 'analysis:answer', kind: 'answer', title: '답이 왜 이것인가', chips: [], body: ['정답 근거'], quote: null }] } }),
}))
vi.mock('@/lib/csat/attempts/answer-server', () => ({
  judgeFirstEligible: (item: { id: string; type_id: string | null; answer: number | null; answer_unknown: boolean }) => item.answer != null && !item.answer_unknown && item.type_id !== 'R-IRRELEVANT' && !item.id.startsWith('H'),
  existingAttempt: async () => st.existing,
  priorExposure: async () => { st.calls.push('prior'); return st.seen },
  loadDxChoice: async (_db: unknown, userId: string, dx: string, itemId: string) => { st.calls.push(`dx:${userId}:${dx}:${itemId}`); return st.dx },
  mainDistractorOf: async () => 5,
  loadApplyCandidate: async () => { st.calls.push('apply'); return { slug: '2024-34', label: '2024 수능 34번', kind: 'type' } },
  saveItemAnswer: async (_db: unknown, w: Record<string, unknown>) => { st.calls.push('save'); st.saved.push(w); return st.save },
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/csat/cause-probe/server', () => ({
  loadProbeRows: async () => { st.calls.push('probe-rows'); return st.probeRows },
  examTakenAt: async () => st.examAt,
  examConfidence: async () => st.examConf,
}))
vi.mock('@/lib/csat/attempts/item-answer', async (orig) => ({ ...(await orig<typeof import('@/lib/csat/attempts/item-answer')>()), loadItemAnswers: async () => st.answers }))

import { POST } from './route'

const M = '11111111-1111-4111-8111-111111111111'
const DX = '22222222-2222-4222-8222-222222222222'
const body = (over: Record<string, unknown> = {}) => ({ analysisVersion: 4, clientMutationId: M, sessionId: 'device-session-1', choice: 2, evidenceSentence: 6, sec: 41, answeredAt: NOW.toISOString(), ...over })
const post = (b: unknown, slug = '2026-34') => POST(new Request('http://x/api', { method: 'POST', body: JSON.stringify(b) }), { params: Promise.resolve({ slug }) })
const practice = (over: Partial<ItemAnswer> = {}): ItemAnswer => ({ attemptId: '1', itemRef: '2026#34', phase: 'practice', isCorrect: false, choice: 2, evidenceSentence: null, evidenceMatch: null, origin: 'app', src: null, answeredAt: '2026-11-13T12:00:00Z', ...over })

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  Object.assign(st, { user: 'u1', open: [true, true], version: 4, answer: 3, type: 'R-BLANK', existing: { status: 'ok', value: null }, seen: { status: 'ok', value: false }, dx: { status: 'ok', value: 2 }, save: 'inserted', saved: [], probeRows: { status: 'ok', value: [] }, examAt: '2026-11-10T03:00:00.000Z', examConf: 'guess', exposure: { data: 9, error: null }, answers: { status: 'ok', answers: [] }, calls: [] })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('POST /api/csat/item/[slug]/answer', () => {
  it('저장 → 노출 원장 → 공개 자료 순서로, 채점 결과와 주 오답 번호만 돌려준다', async () => {
    const res = await post(body())
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const j = await res.json()
    expect(j).toMatchObject({ ok: true, stored: true, isCorrect: false, choice: 2, evidenceMatch: true, mainDistractor: 5 })
    expect(j.reveal.gate.answer).toBe(3)
    expect(st.calls).toEqual(['gate', 'prior', 'save', 'probe-rows', 'rpc:learning_exposure_record:answer_direct:reveal_api:2026#34', 'gate', 'apply'])
    expect(j.apply).toEqual({ slug: '2024-34', label: '2024 수능 34번', kind: 'type' })
    expect(st.saved[0]).toMatchObject({ itemId: '2026#34', phase: 'practice', isCorrect: false, sec: 41, synthetic: true, response: { choice: 2, evidenceSentence: 6, origin: 'app', dxSession: null, evidenceMatch: true, src: null } })
    expect(JSON.stringify(j)).not.toMatch(/choice_rates|correct_rate/)
  })

  it('비로그인 401 · 보류 423 · 판본 다름 409 — 어느 것도 정답을 싣지 않고 저장하지 않는다', async () => {
    st.user = null
    expect((await post(body())).status).toBe(401)
    st.user = 'u1'
    st.open = [false]
    const held = await post(body())
    expect(held.status).toBe(423)
    st.open = [true, true]
    const stale = await post(body({ analysisVersion: 3 }))
    expect(stale.status).toBe(409)
    expect(JSON.stringify(await stale.json())).not.toContain('gate')
    expect(st.saved).toHaveLength(0)
  })

  it('저장 실패 · 원장 실패는 503 이고 정답 자료가 없다', async () => {
    st.save = 'error'
    const a = await post(body())
    expect(a.status).toBe(503)
    expect((await a.json()).reveal).toBeUndefined()
    st.save = 'inserted'
    st.exposure = { data: null, error: { code: 'XX000' } }
    const b = await post(body())
    expect(b.status).toBe(503)
    expect((await b.json()).reveal).toBeUndefined()
  })

  it('기록 사이에 보류가 시작되면 저장 뒤에도 정답을 내지 않는다', async () => {
    st.open = [true, false]
    expect((await post(body())).status).toBe(423)
  })

  it('재전송(같은 제출 번호 · 같은 문항)은 다시 저장하지 않고 같은 공개 자료를 받는다', async () => {
    st.existing = { status: 'ok', value: { itemRef: '2026#34', phase: 'practice' } }
    st.seen = { status: 'ok', value: true }
    const res = await post(body())
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, stored: true })
    expect(st.calls).not.toContain('save')
    expect(st.calls).not.toContain('probe-rows')
  })

  it('같은 제출 번호를 다른 문항에 쓰면 409', async () => {
    st.existing = { status: 'ok', value: { itemRef: '2025#31', phase: 'practice' } }
    expect((await post(body())).status).toBe(409)
    st.existing = { status: 'ok', value: null }
    st.save = 'conflict'
    expect((await post(body())).status).toBe(409)
  })

  it('이미 정답 · 해설을 본 문항은 채점 · 해설은 주되 시도로 남기지 않는다', async () => {
    st.seen = { status: 'ok', value: true }
    const res = await post(body())
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, stored: false, isCorrect: false })
    expect(st.calls).not.toContain('save')
  })

  it('판단 전 걸음(비계)을 받은 시도는 scaffolded 로 저장한다 — 숙달(독립 첫 시도) 미산입 · 참만 받는다', async () => {
    await post(body({ scaffold: true }))
    expect(st.saved.at(-1)).toMatchObject({ scaffolded: true })
    await post(body({ scaffold: 'yes' }))
    expect(st.saved.at(-1)).toMatchObject({ scaffolded: false })
    await post(body())
    expect(st.saved.at(-1)).toMatchObject({ scaffolded: false })
  })

  it('dx — 본인 회차의 고른 답으로 채우고 origin exam · 시간 없음', async () => {
    const res = await post(body({ choice: undefined, dx: DX }))
    expect(res.status).toBe(200)
    expect(st.calls).toContain(`dx:u1:${DX}:2026#34`)
    expect(st.saved[0]).toMatchObject({ sec: null, response: { choice: 2, origin: 'exam', dxSession: DX } })
  })

  // ── 오답 뒤 확인(S6) ──
  const probeRow = (over: Record<string, unknown> = {}) => ({
    probe_id: '2026#34|vocab|-', item_id: '2026#34', analysis_version: 4, probe_rev: 'probe-3', kind: 'vocab', state: 'open',
    content: { stem: '이 글에서 「yield」 의 뜻으로 알맞은 것은?', options: ['산출하다', '굴복하다', '양보하다', '미루다'], target: { word: 'yield' } },
    answer: 1, target_option: null, flags: { depth: true }, review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 3 }, ...over,
  })
  const hintRow = probeRow({ probe_id: '2026#34|hint|-', kind: 'hint', answer: null, content: { steps: [1, 2, 3, 4].map((n) => ({ n, text: `힌트글 ${n}` })), last_step: 4 } })

  it('「가능」 문항을 틀리면 정답 자료 없이 확인 문항만 돌려주고 노출 원장을 쓰지 않는다', async () => {
    st.probeRows = { status: 'ok', value: [probeRow(), hintRow] }
    const res = await post(body({ confidence: 'unsure' }))
    expect(res.status).toBe(200)
    const j = await res.json()
    expect(j).toMatchObject({ ok: true, stored: true, isCorrect: false, choice: 2, probe: { hintSteps: 4, minis: [{ probeId: '2026#34|vocab|-', kind: 'vocab' }] } })
    // 본 문항 정답 · 해설 · 근거 일치 · 주 오답 번호 · 확인 문항 정답 · 표시 · 힌트 글 — 어느 것도 없다
    expect(j.reveal).toBeUndefined()
    expect(j.evidenceMatch).toBeUndefined()
    expect(j.mainDistractor).toBeUndefined()
    expect(JSON.stringify(j)).not.toMatch(/"answer"|"flags"|"review"|"depth"|힌트글|"gate"/)
    expect(st.calls.some((c) => c.startsWith('rpc:learning_exposure_record'))).toBe(false)
    // 확신도 · 실제 시점 · 입력 시각이 판단 기록에 남는다
    expect(st.saved[0]).toMatchObject({ response: { confidence: 'unsure', takenAt: NOW.toISOString(), enteredAt: NOW.toISOString() } })
  })

  it('「불가」 문항(행 없음 · 판본 다름 · 닫힘 · 검수 2명만 통과 · 힌트뿐) · 맞힌 판단 · 이미 본 문항 · 적용 문항에서는 확인이 열리지 않는다', async () => {
    for (const rows of [[], [probeRow({ analysis_version: 3 })], [probeRow({ review: { method: 'per_item_3', reviewer: 'ai', pass: false } })], [probeRow({ review: { method: 'per_item_3', reviewer: 'ai', pass: true, votes: 2 } })], [hintRow], [probeRow({ kind: 'evidence', probe_id: '2026#34|evidence|-' })], [probeRow({ kind: 'contrast', target_option: 5 })]]) {
      st.probeRows = { status: 'ok', value: rows }
      const j = await (await post(body())).json()
      expect(j.probe).toBeUndefined()
      expect(j.reveal.gate.answer).toBe(3)
    }
    st.probeRows = { status: 'ok', value: [probeRow()] }
    const right = await (await post(body({ choice: 3 }))).json()
    expect(right).toMatchObject({ isCorrect: true })
    expect(right.probe).toBeUndefined()
    st.seen = { status: 'ok', value: true }
    expect((await (await post(body())).json()).probe).toBeUndefined()
    st.seen = { status: 'ok', value: false }
    expect((await (await post(body({ phase: 'transfer', src: '2025-31' }))).json()).probe).toBeUndefined()
    // 확인 문항 조회 실패는 확인 없이 기존 공개로 간다(판단 제출을 막지 않는다)
    st.probeRows = { status: 'error' }
    expect((await (await post(body())).json()).reveal.gate.answer).toBe(3)
  })

  it('응답지에서 온 오답(주된 진입) — 시험에서 고른 오답을 겨냥한 확인이 열린다', async () => {
    st.probeRows = { status: 'ok', value: [probeRow(), probeRow({ probe_id: '2026#34|contrast|2', kind: 'contrast', target_option: 2 }), probeRow({ probe_id: '2026#34|contrast|5', kind: 'contrast', target_option: 5 })] }
    const j = await (await post(body({ choice: undefined, dx: DX }))).json()
    expect(j).toMatchObject({ isCorrect: false, choice: 2 })
    expect(j.probe.minis.map((m: { probeId: string }) => m.probeId)).toEqual(['2026#34|vocab|-', '2026#34|contrast|2'])
    expect(j.reveal).toBeUndefined()
    expect(st.saved[0]).toMatchObject({ response: { origin: 'exam', dxSession: DX, confidence: 'guess' } })
  })

  it('확인 중 재전송(같은 제출 번호)은 다시 확인 문항을 받는다 — 정답은 여전히 없다', async () => {
    st.probeRows = { status: 'ok', value: [probeRow()] }
    st.existing = { status: 'ok', value: { itemRef: '2026#34', phase: 'practice' } }
    const j = await (await post(body())).json()
    expect(j.probe.minis).toHaveLength(1)
    expect(j.reveal).toBeUndefined()
    expect(st.calls).not.toContain('save')
  })

  it('확신도 — 정해진 낱말만 받고(그 밖은 400), 고르지 않으면 칸이 없다 · 시험 기록 채움은 시험 시점을 싣는다', async () => {
    expect((await post(body({ confidence: 'half' }))).status).toBe(400)
    await post(body())
    expect(st.saved[0].response).not.toHaveProperty('confidence')
    st.saved.length = 0
    await post(body({ choice: undefined, dx: DX }))
    expect(st.saved[0]).toMatchObject({ response: { origin: 'exam', takenAt: '2026-11-10T03:00:00.000Z', enteredAt: NOW.toISOString(), confidence: 'guess' } })
    // 응답지에서 온 판단은 화면이 보낸 확신도를 받지 않는다 — 응답지 표시만(없으면 칸이 없다)
    st.saved.length = 0
    st.examConf = null
    await post(body({ choice: undefined, dx: DX, confidence: 'sure' }))
    expect(st.saved[0].response).not.toHaveProperty('confidence')
    st.saved.length = 0
    st.examAt = null
    await post(body({ choice: undefined, dx: DX }))
    expect(st.saved[0].response).not.toHaveProperty('takenAt')
  })

  it('남의 회차 · 없는 회차 dx 는 404 이고 저장도 정답도 없다', async () => {
    st.dx = { status: 'ok', value: null }
    const res = await post(body({ dx: DX }))
    expect(res.status).toBe(404)
    expect((await res.json()).reveal).toBeUndefined()
    expect(st.saved).toHaveLength(0)
  })

  it('형식 오류 400 — 답 없음 · 낡은 판단 시각 · 처음 판단에 src · 적용에 src 없음 · 판단 도구 문항 409', async () => {
    expect((await post(body({ choice: 6 }))).status).toBe(400)
    expect((await post(body({ answeredAt: '2026-11-13T00:00:00Z' }))).status).toBe(400)
    expect((await post(body({ src: '2025-31' }))).status).toBe(400)
    expect((await post(body({ phase: 'transfer' }))).status).toBe(400)
    expect((await post(body({ phase: 'transfer', src: '2026-34' }))).status).toBe(400)
    st.type = 'R-IRRELEVANT'
    expect((await post(body())).status).toBe(409)
    expect(st.saved).toHaveLength(0)
  })

  it('적용 제출은 phase transfer · src 를 싣는다', async () => {
    const res = await post(body({ phase: 'transfer', src: '2025-31' }))
    expect(res.status).toBe(200)
    expect(st.saved[0]).toMatchObject({ phase: 'transfer', response: { src: '2025#31' } })
    // 적용 문항에서는 또 다른 적용 문항을 권하지 않는다
    expect((await res.json()).apply).toBeNull()
    expect(st.calls).not.toContain('apply')
  })

  it('재확인은 예정 시각 전이면 거부하고(409 review_not_due) 저장하지 않는다', async () => {
    // 원 문항을 어제 12시에 틀림 → 1일 뒤(오늘 12시)가 예정. 지금은 03시
    st.answers = { status: 'ok', answers: [practice({ itemRef: '2025#31' })] }
    const early = await post(body({ phase: 'delayed', src: '2025-31' }))
    expect(early.status).toBe(409)
    expect((await early.json()).code).toBe('review_not_due')
    expect(st.saved).toHaveLength(0)
    // 예정 시각이 지난 기록이면 받는다
    st.answers = { status: 'ok', answers: [practice({ itemRef: '2025#31', answeredAt: '2026-11-12T12:00:00Z' })] }
    const due = await post(body({ phase: 'delayed', src: '2025-31' }))
    expect(due.status).toBe(200)
    expect(st.saved[0]).toMatchObject({ phase: 'delayed', response: { src: '2025#31' } })
  })

  it('재확인 — 처음 판단 기록이 없으면 409, 기록 조회 실패는 503', async () => {
    const none = await post(body({ phase: 'delayed', src: '2025-31' }))
    expect(none.status).toBe(409)
    expect((await none.json()).code).toBe('review_unavailable')
    st.answers = { status: 'error' }
    expect((await post(body({ phase: 'delayed', src: '2025-31' }))).status).toBe(503)
    expect(st.saved).toHaveLength(0)
  })

  it('묶음 경로(bundle)는 「분석본 근거 ∪ 묶음 허용 근거」로 판정하고, 문항 화면(bundle 없음)은 그대로다', async () => {
    vi.stubEnv('CSAT_BUNDLE_SAMPLES', '1')
    try {
      // M2706#38 — 분석본 근거 [6](모의) · insert-01 acceptEvidence [5](앞 고리)
      const plain = await (await post(body({ evidenceSentence: 5 }), 'M2706-38')).json()
      expect(plain.evidenceMatch).toBe(false)
      expect(plain.reveal.gate.evidence).toEqual([6])
      const inBundle = await (await post(body({ evidenceSentence: 5, bundle: 'insert-01', clientMutationId: '33333333-3333-4333-8333-333333333333' }), 'M2706-38')).json()
      expect(inBundle.evidenceMatch).toBe(true)
      expect(inBundle.reveal.gate.evidence).toEqual([5, 6])
      // 이 문항을 담지 않은 묶음은 넓히지 않는다 · 모양이 틀린 bundle 은 400
      const other = await (await post(body({ evidenceSentence: 5, bundle: 'purpose-01', clientMutationId: '44444444-4444-4444-8444-444444444444' }), 'M2706-38')).json()
      expect(other.evidenceMatch).toBe(false)
      expect((await post(body({ bundle: 'x/y' }), 'M2706-38')).status).toBe(400)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
