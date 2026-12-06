// apps/web/src/lib/csat/attempts/answer-server.ts
//
// **서버 전용** — 「판단 먼저」 제출 라우트(`POST /api/csat/item/[slug]/answer`)가 쓰는 조회 · 저장 조각.
//   · priorExposure   : 이 문항의 정답 · 해설을 이미 본 적이 있나(노출 원장 · 학습 세션). 있으면 그 제출은 독립 시도가 아니다 → 저장하지 않는다.
//   · loadDxChoice    : 본인 시험 기록(`csat_dx_response`)에서 그 문항에 고른 답 — 입력 신뢰도(rq-1)를 통과한 회차만.
//   · mainDistractorOf: 응시자가 가장 많이 고른 오답 **번호만**(비율은 밖으로 내보내지 않는다 — COMMON §6).
//   · saveItemAnswer  : learning_attempt_submit(세션 공개 + 시도 한 트랜잭션 · client_mutation_id 멱등).
// 조회 실패는 「없음」 으로 삼키지 않는다 — error 로 돌려주고 라우트가 fail-closed(503)로 끝낸다.
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { isDiagnosable, recordQuality } from '@/lib/csat/diagnosis/engine/record-quality'
import { canRevealSession } from '@/lib/csat/embargo-gate'
import { stableUuid } from '@/lib/knowledge/practice-writer'

import { v3PairPartners } from '@/lib/csat/inquiry/compare-v3'
import { fromItemSlug } from '@/lib/csat/item-slug'
import { judgmentToolInScope } from '@/lib/csat/judgment/pilot'

import { pickApplyCandidate, rateBand, type RateBand } from './apply-candidate'
import { judgeFirstInScope } from './entry'
import { ITEM_ANSWER_TASK_KEY, parseItemAnswerResponse, type ItemAnswerPhase, type ItemAnswerResponse } from './item-answer'

type Row = Record<string, unknown>
const CHOICES = new Set([1, 2, 3, 4, 5])

export type Lookup<T> = { status: 'ok'; value: T } | { status: 'error' }

/**
 * 이 문항에 「판단 먼저」 를 여는가 — 정답이 확정됐고, 판단 도구(TypeJudgment)가 붙지 않고, 공개 범위(평가원 · 학평은 플래그) 안일 때만.
 * 문항 페이지와 제출 라우트가 같은 판정을 쓴다. 결과는 예/아니오뿐이라 화면으로 가도 정답을 드러내지 않는다.
 */
export function judgeFirstEligible(item: { id: string; type_id: string | null; answer: number | null; answer_unknown: boolean }, o: { bundle?: boolean } = {}): boolean {
  // 기출 묶음 경로는 판단 도구를 붙이지 않는다 — 도구 유형(무관한 문장 등)도 묶음 안에서는 답 · 근거 판단으로 받는다(지시문 5 §5)
  return item.answer != null && !item.answer_unknown && (o.bundle === true || !judgmentToolInScope(item.type_id, item.id)) && judgeFirstInScope(item.id.split('#')[0])
}

/** 같은 제출 id 로 이미 저장된 시도(재전송 판별) */
export async function existingAttempt(db: SupabaseClient, userId: string, mutationId: string): Promise<Lookup<{ itemRef: string | null; phase: string } | null>> {
  const r = await db.from('learning_task_attempts').select('item_ref, phase, task_key').eq('user_id', userId).eq('client_mutation_id', mutationId).maybeSingle()
  if (r.error) return { status: 'error' }
  const row = r.data as Row | null
  if (!row) return { status: 'ok', value: null }
  if (row.task_key !== ITEM_ANSWER_TASK_KEY) return { status: 'error' }
  return { status: 'ok', value: { itemRef: typeof row.item_ref === 'string' ? row.item_ref : null, phase: String(row.phase) } }
}

/** 이 문항의 정답 · 해설 · 도움을 이미 받은 기록이 있나 */
export async function priorExposure(db: SupabaseClient, userId: string, itemId: string): Promise<Lookup<boolean>> {
  const [ex, se] = await Promise.all([
    db.from('learning_exposures').select('id').eq('user_id', userId).eq('item_ref', itemId).limit(1),
    db.from('learning_sessions').select('id').eq('user_id', userId).eq('item_ref', itemId).or('explanation_viewed_at.not.is.null,help_received_at.not.is.null').limit(1),
  ])
  if (ex.error || se.error || !Array.isArray(ex.data) || !Array.isArray(se.data)) return { status: 'error' }
  return { status: 'ok', value: ex.data.length > 0 || se.data.length > 0 }
}

/** 본인 시험 기록에서 그 문항에 고른 답. 남의 회차 · 없는 회차 · 신뢰도 미통과 · 그 문항 무응답은 모두 null(구별해 알려 주지 않는다) */
export async function loadDxChoice(db: SupabaseClient, userId: string, dxSessionId: string, itemId: string): Promise<Lookup<ItemAnswerResponse['choice'] | null>> {
  const s = await db.from('csat_dx_session').select('id').eq('id', dxSessionId).eq('user_id', userId).maybeSingle()
  if (s.error) return { status: 'error' }
  if (!s.data) return { status: 'ok', value: null }
  // 보류 시험 회차의 기록은 읽지 않는다(판정 실패도 보류 — fail-closed)
  if (!(await canRevealSession(dxSessionId))) return { status: 'ok', value: null }
  const r = await db.from('csat_dx_response').select('item_no, item_id, chosen_option').eq('session_id', dxSessionId).limit(200)
  if (r.error || !Array.isArray(r.data)) return { status: 'error' }
  const rows = r.data as Row[]
  const quality = recordQuality(rows.map((x) => ({ no: Number(x.item_no), chosen: typeof x.chosen_option === 'number' ? x.chosen_option : null })))
  if (!isDiagnosable(quality)) return { status: 'ok', value: null }
  const hit = rows.find((x) => x.item_id === itemId)
  const c = hit && typeof hit.chosen_option === 'number' && CHOICES.has(hit.chosen_option) ? (hit.chosen_option as ItemAnswerResponse['choice']) : null
  return { status: 'ok', value: c }
}

/** 응시자가 가장 많이 고른 오답 번호(검증된 통계만). 통계가 없거나 동률 · 0 이면 null. 조회 실패도 null — 주 오답은 없어도 화면이 동작한다 */
export async function mainDistractorOf(db: SupabaseClient, itemId: string, answer: number | null): Promise<number | null> {
  const [examId, noText] = itemId.split('#')
  const no = Number(noText)
  if (!examId || !Number.isInteger(no) || answer == null) return null
  const r = await db.from('csat_item_response_stats').select('choice_rates, answer').eq('exam_id', examId).eq('no', no).eq('verified', true).limit(1)
  if (r.error || !Array.isArray(r.data) || !r.data[0]) return null
  const row = r.data[0] as Row
  // 통계의 정답이 분석의 정답과 다르면(판형 차이 · 정정) 쓰지 않는다
  if (typeof row.answer === 'number' && row.answer !== answer) return null
  return pickMainDistractor(row.choice_rates, answer)
}

/** 순수 — 선택률 배열(1번부터)에서 정답을 뺀 최댓값의 번호. 동률 · 전부 0 · 모양 이상은 null */
export function pickMainDistractor(rates: unknown, answer: number): number | null {
  if (!Array.isArray(rates) || rates.length !== 5) return null
  let best: number | null = null
  let bestRate = 0
  let tie = false
  rates.forEach((v, i) => {
    const n = i + 1
    const rate = typeof v === 'number' ? v : Number(v)
    if (n === answer || !Number.isFinite(rate) || rate <= 0) return
    if (rate > bestRate) { best = n; bestRate = rate; tie = false } else if (rate === bestRate) tie = true
  })
  return tie ? null : best
}

export interface SaveInput {
  userId: string
  synthetic: boolean
  mutationId: string
  /** 기기 세션 id(극장 세션) — 서버 세션 키는 /reveal 라우트와 같은 식으로 만든다 */
  deviceSessionId: string
  itemId: string
  phase: ItemAnswerPhase
  analysisVersion: number | null
  response: ItemAnswerResponse
  isCorrect: boolean
  sec: number | null
  answeredAt: string
  /** 판단 전 걸음(PROCESS_V2 §6 비계)을 받은 시도 — 'hint' 로 남겨 숙달(독립 첫 시도)에서 뺀다. 없으면 independent */
  scaffolded?: boolean
}

export type SaveOutcome = 'inserted' | 'duplicate' | 'conflict' | 'error'

export async function saveItemAnswer(db: SupabaseClient, w: SaveInput): Promise<SaveOutcome> {
  const clientSessionId = stableUuid('theater-session', w.deviceSessionId)
  const { data, error } = await db.rpc('learning_attempt_submit', {
    p_user: w.userId,
    p_mutation: w.mutationId,
    p_reveal_mutation: stableUuid(clientSessionId, 'item-answer-reveal'),
    p_client_session_id: clientSessionId,
    p_activity: 'theater',
    p_phase: w.phase,
    p_item_ref: w.itemId,
    p_help_level: w.scaffolded ? 'hint' : 'independent',
    p_answered_at: w.answeredAt,
    p_synthetic: w.synthetic,
    p_task_key: ITEM_ANSWER_TASK_KEY,
    p_application_id: null,
    p_content_hash: `item-answer:av${w.analysisVersion ?? 'none'}`,
    p_response: w.response,
    p_is_correct: w.isCorrect,
    p_sec: w.sec,
  })
  if (error) {
    console.error('[csat-item-answer] submit failed', (error as { code?: string }).code ?? 'unknown')
    return 'error'
  }
  const row = (Array.isArray(data) ? data[0] : data) as { outcome?: string } | null
  const o = row?.outcome
  return o === 'inserted' || o === 'duplicate' || o === 'conflict' ? o : 'error'
}

/** 서버가 한 번에 주는 최대 행 수(PostgREST 기본 상한) */
const PAGE = 1000
const MAX_PAGES = 30

/**
 * 한 학습자의 표 한 장에서 item_ref 를 **끝까지** 읽는다 — 고유 키(id) 커서로 넘긴다(OFFSET 없음).
 * 1,000행 상한에 조용히 잘리면 「이미 본 문항」 을 놓쳐 본 문항을 처음 보는 문항으로 권하게 된다. 실패 · 상한 초과는 null.
 */
async function allItemRefs(db: SupabaseClient, table: 'learning_exposures' | 'learning_sessions' | 'learning_task_attempts', userId: string, taskKey?: string): Promise<string[] | null> {
  const out: string[] = []
  let cursor: string | number | null = null
  for (let page = 0; page < MAX_PAGES; page++) {
    let q = db.from(table).select('id, item_ref').eq('user_id', userId)
    if (taskKey) q = q.eq('task_key', taskKey)
    if (cursor != null) q = q.gt('id', cursor)
    const r = await q.order('id', { ascending: true }).limit(PAGE)
    if (r.error || !Array.isArray(r.data)) return null
    const rows = r.data as Row[]
    for (const row of rows) if (typeof row.item_ref === 'string') out.push(row.item_ref)
    if (rows.length < PAGE) return out
    const last = rows[rows.length - 1].id
    if (typeof last !== 'string' && typeof last !== 'number') return null
    cursor = last
  }
  return null
}

export interface ApplyNext {
  slug: string
  label: string
  /** pair = 검수된 비교 쌍의 상대 · type = 같은 유형의 다른 문항 */
  kind: 'pair' | 'type'
}

/**
 * 대조 뒤에 권할 적용 문항 하나(없으면 null). 후보 규칙은 `apply-candidate.ts`.
 *   pairs    = 공개 자료의 검수된 v3 비교 쌍(공개 · 판본 결속을 이미 지난 것)
 *   siblings = 같은 유형의 공개 문항(보류 회차 제외 — `revealedSkeletonSiblings`)
 * 이미 본 문항은 이 학습자의 시도 · 노출 원장 · 학습 세션에서 모은다. 조회가 하나라도 실패하면 권하지 않는다(본 문항을 「처음 보는 문항」 으로 내지 않게).
 * 정답률은 구간으로만 쓰고 반환값에 싣지 않는다.
 */
export async function loadApplyCandidate(
  db: SupabaseClient,
  userId: string,
  item: { id: string; type_id: string | null },
  pairs: readonly { otherSlug: string; otherLabel: string }[],
  siblings: readonly { id: string; slug: string; exam_label: string; no: number }[],
): Promise<ApplyNext | null> {
  const [ex, se, at] = await Promise.all([
    allItemRefs(db, 'learning_exposures', userId),
    allItemRefs(db, 'learning_sessions', userId),
    allItemRefs(db, 'learning_task_attempts', userId, ITEM_ANSWER_TASK_KEY),
  ])
  if (!ex || !se || !at) return null
  // 이 문항에서 출발한 적용 문항을 이미 풀었으면 또 권하지 않는다(다시 열 때마다 새 문항을 소모하지 않게). 조회 실패도 권하지 않는다
  const applied = await db.from('learning_task_attempts').select('id').eq('user_id', userId).eq('task_key', ITEM_ANSWER_TASK_KEY).eq('phase', 'transfer').eq('response->>src', item.id).limit(1)
  if (applied.error || !Array.isArray(applied.data) || applied.data.length > 0) return null
  const seen = new Set<string>([...ex, ...se, ...at])

  // 정답률 구간 — 같은 유형 문항들의 회차만 읽는다. 실패하면 구간 없이(통계 없음과 같게) 고른다
  const bands = new Map<string, RateBand | null>()
  //   서버는 한 번에 1,000행까지만 준다(2026-11-14 실측: 평가원 25회차를 통째로 읽으면 정확히 1,000행에서 잘렸다).
  //   필요한 번호만 · 회차 10개씩 읽어 한 번의 응답이 상한에 닿지 않게 한다(10회차 × 45번 = 450행 이하). 닿으면 그 묶음은 버린다
  const ids = [item.id, ...siblings.map((s) => s.id)]
  const exams = [...new Set(ids.map((id) => id.split('#')[0]))]
  const nos = [...new Set(ids.map((id) => Number(id.split('#')[1])).filter((n) => Number.isInteger(n)))]
  for (let i = 0; i < exams.length && nos.length; i += 10) {
    const r = await db.from('csat_item_response_stats').select('exam_id, no, correct_rate').eq('verified', true).in('exam_id', exams.slice(i, i + 10)).in('no', nos).limit(PAGE)
    if (r.error || !Array.isArray(r.data)) break
    if (r.data.length >= PAGE) continue
    for (const row of r.data as Row[]) bands.set(`${String(row.exam_id)}#${String(row.no)}`, rateBand(row.correct_rate == null ? null : Number(row.correct_rate)))
  }
  const typeOf = new Map<string, string | null>(v3PairPartners(item.id).map((x) => [x.id, x.type]))
  for (const s of siblings) typeOf.set(s.id, item.type_id)
  const pairById = new Map(pairs.map((x) => [fromItemSlug(x.otherSlug), x]))
  const sibById = new Map(siblings.map((s) => [s.id, s]))
  const pick = pickApplyCandidate({
    current: { id: item.id, band: bands.get(item.id) ?? null },
    pairs: [...pairById.keys()],
    siblings: siblings.map((s) => ({ id: s.id, band: bands.get(s.id) ?? null })),
    seen,
    held: new Set(),
    eligible: (id) => judgeFirstInScope(id.split('#')[0]) && !judgmentToolInScope(typeOf.get(id) ?? null, id),
  })
  if (!pick) return null
  if (pick.kind === 'pair') {
    const x = pairById.get(pick.id)
    return x ? { slug: x.otherSlug, label: x.otherLabel, kind: 'pair' } : null
  }
  const s = sibById.get(pick.id)
  return s ? { slug: s.slug, label: `${s.exam_label} ${s.no}번`, kind: 'type' } : null
}

/**
 * 이 문항 · 이 단계에 남긴 내 첫 판단(고른 답 · 짚은 문장). 다시 열었을 때 「내 판단과 대조」 를 되살리는 데 쓴다.
 * 정오 · 정답은 돌려주지 않는다 — 화면은 정답 자료를 다시 받은 뒤에 맞대어 본다. 없거나 조회 실패면 null.
 */
export async function loadOwnFirstAnswer(db: SupabaseClient, userId: string, itemId: string, phase: ItemAnswerPhase): Promise<{ choice: number; evidenceSentence: number | null } | null> {
  const r = await db.from('learning_task_attempts').select('response')
    .eq('user_id', userId).eq('task_key', ITEM_ANSWER_TASK_KEY).eq('item_ref', itemId).eq('phase', phase)
    .order('answered_at', { ascending: true }).order('id', { ascending: true }).limit(1)
  if (r.error || !Array.isArray(r.data) || !r.data[0]) return null
  const resp = parseItemAnswerResponse((r.data[0] as Row).response)
  return resp ? { choice: resp.choice, evidenceSentence: resp.evidenceSentence } : null
}
