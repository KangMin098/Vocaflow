// apps/web/src/app/api/csat/item/[slug]/answer/route.ts
//
// POST /api/csat/item/[slug]/answer — 「판단 먼저」 제출. 학습자가 고른 답 · 근거 문장을 서버가 채점해 독립 시도로 남긴 뒤에만
// 정답 · 해설(공개 자료)을 돌려준다. 문항 페이지의 첫 HTML · RSC 에는 정답이 없다(기존 계약 — `lib/csat/lecture/answer-split.ts`).
//
// 본문: { analysisVersion, clientMutationId(uuid), sessionId(기기 극장 세션), choice(1~5) | dx(uuid), evidenceSentence(0부터 · null 가능),
//         sec, answeredAt(ISO), phase?('practice'|'transfer'|'delayed'), src?(원 문항 slug), bundle?(묶음 id) }
// bundle 이 오고 그 묶음이 이 문항을 담으면 근거 일치를 「분석본 근거 ∪ 묶음 허용 근거」로 판정한다(지시문 5 §3 · 문항 화면은 보내지 않는다).
// 순서(fail-closed · judgment 라우트와 같은 뼈대):
//   인증(401) → 형식(400) → 보류(423) → 문항(404 · 503) → 분석 판본 결속(409) → 채점 가능(409) → dx 는 본인 회차만(404)
//   → 재확인은 예정 시각 뒤에만(409) → 이미 본 문항이면 저장하지 않음 → **시도 저장** → 노출 원장(answer_direct · reveal_api) 커밋
//   → 마지막 보류 관문 → 공개 자료(200). 저장 · 원장이 실패하면 503 이고 본문에 정답 자료가 없다. 모든 응답 no-store.
// 같은 clientMutationId 재전송은 같은 시도(멱등) — 다시 공개 자료를 받는다. 다른 내용이면 409.
// 선택률은 가장 많이 고른 오답 **번호만** 싣는다(비율 없음).
//
// 오답 후속 확인(S6 · S7): 주된 진입은 **시험 응답지에서 온 오답**(dx)이다 — 시험에서 고른 오답을 겨냥해 열린다. 분석 화면 안의 판단에서도 같은 길로 열린다.
//   틀렸고 · 처음 판단이고 · 이 문항에 열린 미니 문항이 있으면 **정답을 내보내지 않고** `probe`(정답 없는 미니 문항 투영)만 돌려준다.
//   노출 원장도 아직 쓰지 않는다 — 정답 공개는 /probe 라우트의 finish 에서 한다. 미니 문항이 없으면 기존대로 바로 공개.

import { NextResponse } from 'next/server'

import { existingAttempt, judgeFirstEligible, loadApplyCandidate, loadDxChoice, mainDistractorOf, priorExposure, saveItemAnswer } from '@/lib/csat/attempts/answer-server'
import { loadItemAnswers, nextReviewAt, type ItemAnswerPhase, type ItemAnswerResponse } from '@/lib/csat/attempts/item-answer'
import { learnerContext, readJson } from '@/lib/csat/diagnosis/route-helpers'
import { bundleAcceptEvidence, bundleHasItem, isFlowId } from '@/lib/csat/bundles/load'
import { canRevealItem, revealHeldResponse } from '@/lib/csat/embargo-gate'
import { fromItemSlug } from '@/lib/csat/item-slug'
import { loadTheaterAnswer } from '@/lib/csat/judgment-reveal'
import { loadCsatItemExplain } from '@/lib/csat/learner'
import { stableUuid } from '@/lib/knowledge/practice-writer'
import { CONFIDENCE, projectProbes, type Confidence } from '@/lib/csat/cause-probe/availability'
import { examConfidence, examTakenAt, loadProbeRows } from '@/lib/csat/cause-probe/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE = { 'cache-control': 'no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SLUG = /^[A-Za-z0-9]+-\d{1,2}$/
const PHASES = new Set<ItemAnswerPhase>(['practice', 'transfer', 'delayed'])
/** 판단 시각은 지금과 이만큼만 어긋날 수 있다 — 정답을 받으려면 온라인이어야 하므로 오래된 제출은 없다 */
const SKEW_MS = 10 * 60_000
const fail = (status: number, error: string, code?: string) => NextResponse.json({ ok: false, error, ...(code ? { code } : {}) }, { status, headers: NO_STORE })
const UNAVAILABLE = '지금은 판단을 채점할 수 없어요. 잠시 뒤 다시 시도해 주세요'

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await learnerContext()
  if (ctx instanceof NextResponse) {
    ctx.headers.set('cache-control', 'no-store')
    return ctx
  }
  const { slug } = await params
  if (!SLUG.test(slug)) return fail(404, '문항을 찾지 못했어요')
  const now = Date.now()
  const o = ((await readJson(req)) ?? {}) as Record<string, unknown>
  const mutationId = typeof o.clientMutationId === 'string' && UUID.test(o.clientMutationId) ? o.clientMutationId.toLowerCase() : null
  const sessionId = typeof o.sessionId === 'string' && o.sessionId.length >= 8 && o.sessionId.length <= 120 ? o.sessionId : null
  const analysisVersion = typeof o.analysisVersion === 'number' && Number.isInteger(o.analysisVersion) ? o.analysisVersion : o.analysisVersion === null ? null : undefined
  const bundleId = o.bundle == null ? null : typeof o.bundle === 'string' && isFlowId(o.bundle) ? o.bundle : undefined
  const dx = o.dx == null ? null : typeof o.dx === 'string' && UUID.test(o.dx) ? o.dx.toLowerCase() : undefined
  const choiceIn = typeof o.choice === 'number' && Number.isInteger(o.choice) && o.choice >= 1 && o.choice <= 5 ? (o.choice as ItemAnswerResponse['choice']) : null
  const evidenceSentence = o.evidenceSentence == null ? null : typeof o.evidenceSentence === 'number' && Number.isInteger(o.evidenceSentence) && o.evidenceSentence >= 0 && o.evidenceSentence < 400 ? o.evidenceSentence : undefined
  const sec = o.sec == null ? null : typeof o.sec === 'number' && Number.isInteger(o.sec) && o.sec >= 0 && o.sec <= 7200 ? o.sec : undefined
  const at = typeof o.answeredAt === 'string' ? Date.parse(o.answeredAt) : Number.NaN
  const phase = o.phase == null ? 'practice' : typeof o.phase === 'string' && PHASES.has(o.phase as ItemAnswerPhase) ? (o.phase as ItemAnswerPhase) : undefined
  const srcSlug = o.src == null ? null : typeof o.src === 'string' && SLUG.test(o.src) ? o.src : undefined
  // 판단 전 걸음(비계)을 받은 시도 — 숙달에 넣지 않는다(PROCESS_V2 §6 · 독립 첫 시도만). 참만 받는다
  const scaffolded = o.scaffold === true
  const confidence = o.confidence == null ? null : typeof o.confidence === 'string' && (CONFIDENCE as readonly string[]).includes(o.confidence) ? (o.confidence as Confidence) : undefined
  if (!mutationId || !sessionId || analysisVersion === undefined || bundleId === undefined || dx === undefined || evidenceSentence === undefined || sec === undefined || phase === undefined || srcSlug === undefined || confidence === undefined
    || !Number.isFinite(at) || Math.abs(at - now) > SKEW_MS || (dx == null && choiceIn == null)) return fail(400, '요청 형식이 올바르지 않아요')
  const itemId = fromItemSlug(slug)
  const src = srcSlug ? fromItemSlug(srcSlug) : null
  // 적용 · 재확인은 출발한 원 문항이 있어야 하고, 처음 판단에는 없어야 한다. 시험 기록 채움은 처음 판단에만
  if ((phase === 'practice') !== (src == null) || src === itemId || (dx != null && phase !== 'practice')) return fail(400, '요청 형식이 올바르지 않아요')
  const answeredAt = new Date(at).toISOString()

  if (!(await canRevealItem(itemId))) return revealHeldResponse()
  const { item, error, held } = await loadCsatItemExplain(itemId)
  if (held) return revealHeldResponse()
  if (error) return fail(503, UNAVAILABLE)
  if (!item) return fail(404, '문항을 찾지 못했어요')
  if ((item.analysis_version ?? null) !== analysisVersion) return fail(409, '해설이 새 판본으로 바뀌었어요. 화면을 새로 열어 주세요', 'stale')
  // 정답이 확정되지 않은 문항 · 판단 도구(TypeJudgment)가 붙는 문항은 이 경로로 채점하지 않는다(도구가 자기 판단 경로를 가진다)
  // 학력평가는 기능 플래그가 켜졌을 때만(권리 결정 전 새 경로 공개 금지)
  if (!judgeFirstEligible(item, { bundle: bundleHasItem(bundleId, itemId) })) return fail(409, '이 문항은 여기서 판단을 받지 않아요', 'not_gradable')

  const prev = await existingAttempt(ctx.db, ctx.userId, mutationId)
  if (prev.status === 'error') return fail(503, UNAVAILABLE)
  if (prev.value && (prev.value.itemRef !== itemId || prev.value.phase !== phase)) return fail(409, '같은 제출 번호로 다른 판단을 보낼 수 없어요', 'conflict')
  const resend = prev.value != null

  // 시험 기록 채움 — 본인 회차 · 입력 신뢰도 통과 · 그 문항에 답이 있을 때만. 아니면 404(남의 회차인지 알려 주지 않는다)
  let choice = choiceIn
  if (dx != null) {
    const d = await loadDxChoice(ctx.db, ctx.userId, dx, itemId)
    if (d.status === 'error') return fail(503, UNAVAILABLE)
    if (d.value == null) return fail(404, '시험 기록을 찾지 못했어요', 'dx_not_found')
    choice = d.value
  }
  if (choice == null) return fail(400, '요청 형식이 올바르지 않아요')

  // 재확인은 서버 기록으로 계산한 예정 시각 뒤에만 받는다(재전송은 이미 받은 것)
  if (phase === 'delayed' && !resend) {
    const mine = await loadItemAnswers(ctx.db, ctx.userId)
    if (mine.status !== 'ok') return fail(503, UNAVAILABLE)
    const due = nextReviewAt(src as string, mine.answers)
    if (due == null) return fail(409, '재확인할 처음 판단 기록이 없어요', 'review_unavailable')
    if (Date.parse(due) > now) return fail(409, '아직 재확인할 때가 아니에요', 'review_not_due')
  }

  const loaded = await loadTheaterAnswer(item)
  const extra = bundleAcceptEvidence(bundleId, itemId).filter((s) => !loaded.reveal.gate.evidence.includes(s))
  const evidence = [...loaded.reveal.gate.evidence, ...extra].sort((a, b) => a - b)
  // 묶음 경로의 공개 자료도 같은 근거로 — 그림(실선 막대)과 「근거 같음」이 어긋나지 않게
  const reveal = extra.length ? { ...loaded.reveal, gate: { ...loaded.reveal.gate, evidence } } : loaded.reveal
  const isCorrect = choice === item.answer
  const evidenceMatch = evidenceSentence == null || evidence.length === 0 ? null : evidence.includes(evidenceSentence)
  // 실제 시점 · 입력 시각 — 시험 기록 채움은 시험 시점(읽지 못하면 입력 시각으로 두지 않고 칸을 비운다)
  const takenAt = dx != null ? await examTakenAt(ctx.db, ctx.userId, dx) : answeredAt
  // 확신도 — 시험 기록에서 온 판단은 응답지의 표시를 그대로 쓴다(화면에서 보낸 값은 받지 않는다 · S7 §1)
  const conf = dx != null ? await examConfidence(ctx.db, ctx.userId, dx, itemId) : confidence
  const response: ItemAnswerResponse = { choice, evidenceSentence, origin: dx != null ? 'exam' : 'app', dxSession: dx, evidenceMatch, src, ...(conf ? { confidence: conf } : {}), ...(takenAt ? { takenAt } : {}), enteredAt: answeredAt }

  // 이미 정답 · 해설을 본 문항의 제출은 독립 시도가 아니다 — 채점 결과와 해설은 주되 시도로 남기지 않는다
  let stored = resend
  const seen = await priorExposure(ctx.db, ctx.userId, itemId)
  if (seen.status === 'error') return fail(503, UNAVAILABLE)
  if (!resend && !seen.value) {
    const saved = await saveItemAnswer(ctx.db, { userId: ctx.userId, synthetic: ctx.synthetic, mutationId, deviceSessionId: sessionId, itemId, phase, analysisVersion, response, isCorrect, sec: dx != null ? null : sec, answeredAt, scaffolded: dx == null && scaffolded })
    if (saved === 'conflict') return fail(409, '같은 제출 번호로 다른 판단을 보낼 수 없어요', 'conflict')
    if (saved === 'error') return fail(503, UNAVAILABLE)
    stored = true
  }

  // 오답 후속 확인 — 독립 시도로 남은 처음 판단이 틀렸고, 아직 정답을 받지 않았고, 열린 미니 문항이 있을 때만.
  // 정답 · 해설 · 근거 일치 여부를 싣지 않는다(원장도 쓰지 않는다). 미니 문항 조회가 실패하면 후속 확인 없이 기존 공개로 간다
  if (!isCorrect && phase === 'practice' && stored && !seen.value) {
    const rows = await loadProbeRows(createAdminClient() as unknown as SupabaseClient, itemId)
    const probe = rows.status === 'ok' ? projectProbes(rows.value, analysisVersion, choice) : null
    if (probe) return NextResponse.json({ ok: true, stored, isCorrect: false, choice, evidenceSentence, probe }, { headers: NO_STORE })
  }

  // 정답을 내보내기 전에 노출 원장을 커밋한다(같은 제출 = 같은 원장 행)
  const { data: exposureId, error: recErr } = await ctx.db.rpc('learning_exposure_record', {
    p_user: ctx.userId,
    p_client_exposure_id: stableUuid(mutationId, 'item-answer-exposure'),
    p_item_ref: itemId,
    p_kind: 'answer_direct',
    p_source: 'reveal_api',
    p_analysis_version: analysisVersion,
    p_lecture_version: null,
    p_lecture_digest: null,
    p_cue_id: null,
    p_occurred_at: new Date(now).toISOString(),
    p_synthetic: ctx.synthetic,
  })
  if (recErr || exposureId == null) {
    console.error('[csat-item-answer] exposure record failed', recErr?.code ?? 'no-id')
    return fail(503, UNAVAILABLE)
  }
  if (!(await canRevealItem(itemId))) return revealHeldResponse()
  const mainDistractor = await mainDistractorOf(ctx.db, itemId, item.answer)
  // 적용 문항은 처음 판단 뒤에만 권한다(적용 · 재확인 문항에서 다시 가지를 치지 않는다)
  const apply = phase === 'practice' ? await loadApplyCandidate(ctx.db, ctx.userId, item, loaded.reveal.v3Pairs ?? [], loaded.siblings ?? []) : null
  return NextResponse.json({ ok: true, stored, isCorrect, choice, evidenceSentence, evidenceMatch, mainDistractor, apply, reveal }, { headers: NO_STORE })
}
