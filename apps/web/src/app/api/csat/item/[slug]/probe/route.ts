// apps/web/src/app/api/csat/item/[slug]/probe/route.ts
//
// POST /api/csat/item/[slug]/probe — 오답 후속 확인(S6 · S7). 틀린 판단(주로 **시험 응답지에서 온 오답**) 뒤, 정답을 받기 **전에** 하는 세 가지 동작.
// 채점하는 시험이 아니라 분석의 사고 단계다 — 기록은 그 문항에서 무엇을 놓쳤는지의 설명으로만 쓴다(점수 · 학습지도 칸 상태의 재료가 아니다).
//   action 'mini'   : 미니 문항 한 개에 답한다 → 서버 채점 · 기록(cause-probe) → { correct, answer(그 미니 문항의 정답 번호) }
//   action 'retry'  : 힌트 단계에서 본 문항을 다시 푼다 → 서버 채점 · 기록(cause-retry · help hint) → { correct, done, nextHint }
//                     단계는 서버가 센다(1 = 힌트 없이). 틀리면 다음 단계의 힌트 글 하나만 돌려준다 — 힌트를 미리 받을 수 없다
//   action 'finish' : 끝내거나 건너뛴다 → 노출 원장 커밋 → 정답 · 해설(공개 자료). 판단 제출의 꼬리와 같은 응답
//
// 본문 공통: { action, analysisVersion, sessionId(기기 극장 세션), answerMutation(그 판단의 제출 번호 uuid) }
// 순서(fail-closed): 인증(401) → 형식(400) → 보류(423) → 문항(404 · 503) → 판본 결속(409) → **그 판단이 본인 것 · 이 문항 · 오답인가(404 · 409)**
//   → 동작. 미니 문항의 정답 · 힌트 글 · 본 문항 정답은 해당 동작의 응답에만 싣는다. 모든 응답 no-store.
// 건너뛰기 = 'mini' · 'retry' 없이 'finish' — 기록이 없으므로 그 문항은 「판단 불가」 로 읽힌다(`foldFollowups` skipped).

import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'

import { loadApplyCandidate, mainDistractorOf } from '@/lib/csat/attempts/answer-server'
import { ITEM_ANSWER_TASK_KEY } from '@/lib/csat/attempts/item-answer'
import { CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY } from '@/lib/csat/cause-probe/availability'
import { HINT_MIN_STEPS } from '@/lib/csat/cause-probe/build'
import { findMini, hintSteps, loadProbeRows, loadProgress, saveCauseAttempt } from '@/lib/csat/cause-probe/server'
import { learnerContext, readJson } from '@/lib/csat/diagnosis/route-helpers'
import { canRevealItem, revealHeldResponse } from '@/lib/csat/embargo-gate'
import { fromItemSlug } from '@/lib/csat/item-slug'
import { loadTheaterAnswer } from '@/lib/csat/judgment-reveal'
import { loadCsatItemExplain } from '@/lib/csat/learner'
import { stableUuid } from '@/lib/knowledge/practice-writer'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'cache-control': 'no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG = /^[A-Za-z0-9]+-\d{1,2}$/
const ACTIONS = new Set(['mini', 'retry', 'finish'])
const fail = (status: number, error: string, code?: string) => NextResponse.json({ ok: false, error, ...(code ? { code } : {}) }, { status, headers: NO_STORE })
const UNAVAILABLE = '지금은 확인할 수 없어요. 잠시 뒤 다시 시도해 주세요'

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) {
    ctx.headers.set('cache-control', 'no-store')
    return ctx
  }
  const { slug } = await params
  if (!SLUG.test(slug)) return fail(404, '문항을 찾지 못했어요')
  const o = ((await readJson(req)) ?? {}) as Record<string, unknown>
  const action = typeof o.action === 'string' && ACTIONS.has(o.action) ? (o.action as 'mini' | 'retry' | 'finish') : null
  const sessionId = typeof o.sessionId === 'string' && o.sessionId.length >= 8 && o.sessionId.length <= 120 ? o.sessionId : null
  const answerMutation = typeof o.answerMutation === 'string' && UUID.test(o.answerMutation) ? o.answerMutation.toLowerCase() : null
  const analysisVersion = typeof o.analysisVersion === 'number' && Number.isInteger(o.analysisVersion) ? o.analysisVersion : o.analysisVersion === null ? null : undefined
  const choice = typeof o.choice === 'number' && Number.isInteger(o.choice) && o.choice >= 1 && o.choice <= 5 ? o.choice : null
  const sec = o.sec == null ? null : typeof o.sec === 'number' && Number.isInteger(o.sec) && o.sec >= 0 && o.sec <= 7200 ? o.sec : undefined
  if (!action || !sessionId || !answerMutation || analysisVersion === undefined || sec === undefined || (action !== 'finish' && choice == null)) return fail(400, '요청 형식이 올바르지 않아요')
  const itemId = fromItemSlug(slug)

  if (!(await canRevealItem(itemId))) return revealHeldResponse()
  const { item, error, held } = await loadCsatItemExplain(itemId)
  if (held) return revealHeldResponse()
  if (error) return fail(503, UNAVAILABLE)
  if (!item || item.answer == null) return fail(404, '문항을 찾지 못했어요')
  if ((item.analysis_version ?? null) !== analysisVersion) return fail(409, '해설이 새 판본으로 바뀌었어요. 화면을 새로 열어 주세요', 'stale')

  // 그 판단 — 본인 것 · 이 문항 · 처음 판단 · 오답이어야 한다(남의 것인지 알려 주지 않는다)
  const a = await ctx.db.from('learning_task_attempts').select('item_ref, task_key, phase, is_correct, response').eq('user_id', ctx.userId).eq('client_mutation_id', answerMutation).maybeSingle()
  if (a.error) return fail(503, UNAVAILABLE)
  const att = a.data as { item_ref?: unknown; task_key?: unknown; phase?: unknown; is_correct?: unknown; response?: Record<string, unknown> | null } | null
  if (!att || att.task_key !== ITEM_ANSWER_TASK_KEY || att.item_ref !== itemId || att.phase !== 'practice') return fail(404, '판단 기록을 찾지 못했어요')
  if (att.is_correct !== false) return fail(409, '틀린 판단에서만 확인할 수 있어요', 'not_wrong')
  const judged = att.response ?? {}
  const wrongChoice = typeof judged.choice === 'number' ? judged.choice : null
  const now = new Date().toISOString()
  // 후속 확인 응답의 공통 칸 — 답한 때 · 입력한 때(앱에서 바로 하므로 같다) · 판단과의 연결 · 시험 응답지에서 온 오답이면 그 회차와 시험 시점
  const common = {
    wrongChoice, answerMutation, takenAt: now, enteredAt: now,
    origin: judged.origin === 'exam' ? 'exam' : 'app',
    dxSession: typeof judged.dxSession === 'string' ? judged.dxSession : null,
    sourceTakenAt: typeof judged.takenAt === 'string' ? judged.takenAt : null,
    ...(typeof judged.confidence === 'string' ? { confidence: judged.confidence } : {}),
  }

  if (action === 'finish') {
    // 정답을 내보내기 전에 노출 원장을 커밋한다 — 판단 제출과 같은 원장 행 번호(같은 판단 = 한 행)
    const { data: exposureId, error: recErr } = await ctx.db.rpc('learning_exposure_record', {
      p_user: ctx.userId, p_client_exposure_id: stableUuid(answerMutation, 'item-answer-exposure'), p_item_ref: itemId, p_kind: 'answer_direct', p_source: 'reveal_api',
      p_analysis_version: analysisVersion, p_lecture_version: null, p_lecture_digest: null, p_cue_id: null, p_occurred_at: now, p_synthetic: ctx.synthetic,
    })
    if (recErr || exposureId == null) {
      console.error('[csat-cause-probe] exposure record failed', recErr?.code ?? 'no-id')
      return fail(503, UNAVAILABLE)
    }
    if (!(await canRevealItem(itemId))) return revealHeldResponse()
    const loaded = await loadTheaterAnswer(item)
    const mainDistractor = await mainDistractorOf(ctx.db, itemId, item.answer)
    const apply = await loadApplyCandidate(ctx.db, ctx.userId, item, loaded.reveal.v3Pairs ?? [], loaded.siblings ?? [])
    const evidenceSentence = typeof judged.evidenceSentence === 'number' ? judged.evidenceSentence : null
    const evidenceMatch = typeof judged.evidenceMatch === 'boolean' ? judged.evidenceMatch : null
    return NextResponse.json({ ok: true, stored: true, isCorrect: false, choice: wrongChoice, evidenceSentence, evidenceMatch, mainDistractor, apply, reveal: loaded.reveal }, { headers: NO_STORE })
  }

  // 정답을 이미 받았으면(다른 탭 · 해설 먼저) 미니 문항 · 다시 풀기를 받지 않는다 — 독립적이지 않은 응답을 근거로 남기지 않는다
  const exposed = await ctx.db.from('learning_exposures').select('id').eq('user_id', ctx.userId).eq('item_ref', itemId).limit(1)
  if (exposed.error || !Array.isArray(exposed.data)) return fail(503, UNAVAILABLE)
  if (exposed.data.length > 0) return fail(409, '이미 정답을 확인한 문항이에요', 'revealed')

  const rows = await loadProbeRows(createAdminClient() as unknown as SupabaseClient, itemId)
  if (rows.status === 'error') return fail(503, UNAVAILABLE)
  const progress = await loadProgress(ctx.db, ctx.userId, itemId, answerMutation)
  if (progress.status === 'error') return fail(503, UNAVAILABLE)

  if (action === 'mini') {
    const probeId = typeof o.probeId === 'string' && o.probeId.length <= 200 ? o.probeId : null
    const row = probeId ? findMini(rows.value, analysisVersion, wrongChoice, probeId) : null
    if (!row || row.answer == null) return fail(404, '확인 문항을 찾지 못했어요')
    if ((choice as number) > (row.content.options?.length ?? 0)) return fail(400, '요청 형식이 올바르지 않아요')
    const correct = choice === row.answer
    const saved = await saveCauseAttempt(ctx.db, {
      userId: ctx.userId, synthetic: ctx.synthetic, deviceSessionId: sessionId, itemId, analysisVersion, taskKey: CAUSE_PROBE_TASK_KEY, unit: row.probe_id,
      response: { probe_id: row.probe_id, kind: row.kind, choice, probeRev: row.probe_rev, ...common }, isCorrect: correct, sec, answeredAt: now,
    })
    if (saved === 'error' || saved === 'conflict') return fail(503, UNAVAILABLE)
    return NextResponse.json({ ok: true, correct, answer: row.answer }, { headers: NO_STORE })
  }

  // retry — 단계는 서버 기록으로 센다
  const steps = hintSteps(rows.value, analysisVersion, wrongChoice)
  if (steps.length < HINT_MIN_STEPS) return fail(404, '이 문항에는 다시 풀기 단계가 없어요')
  if (progress.value.solved) return fail(409, '이미 맞힌 문항이에요', 'solved')
  const step = progress.value.retrySteps.length + 1
  if (step > steps.length) return fail(409, '다시 풀 단계를 모두 썼어요', 'exhausted')
  const correct = choice === item.answer
  const saved = await saveCauseAttempt(ctx.db, {
    userId: ctx.userId, synthetic: ctx.synthetic, deviceSessionId: sessionId, itemId, analysisVersion, taskKey: CAUSE_RETRY_TASK_KEY, unit: `step-${step}`,
    response: { step, choice, lastStep: steps.length, ...common }, isCorrect: correct, sec, answeredAt: now,
  })
  if (saved === 'error' || saved === 'conflict') return fail(503, UNAVAILABLE)
  const done = correct || step >= steps.length
  return NextResponse.json({ ok: true, correct, step, done, nextHint: done ? null : { n: step + 1, text: steps[step].text } }, { headers: NO_STORE })
}
