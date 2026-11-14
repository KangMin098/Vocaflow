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

import { judgmentToolInScope } from '@/lib/csat/judgment/pilot'

import { judgeFirstInScope } from './entry'
import { ITEM_ANSWER_TASK_KEY, type ItemAnswerPhase, type ItemAnswerResponse } from './item-answer'

type Row = Record<string, unknown>
const CHOICES = new Set([1, 2, 3, 4, 5])

export type Lookup<T> = { status: 'ok'; value: T } | { status: 'error' }

/**
 * 이 문항에 「판단 먼저」 를 여는가 — 정답이 확정됐고, 판단 도구(TypeJudgment)가 붙지 않고, 공개 범위(평가원 · 학평은 플래그) 안일 때만.
 * 문항 페이지와 제출 라우트가 같은 판정을 쓴다. 결과는 예/아니오뿐이라 화면으로 가도 정답을 드러내지 않는다.
 */
export function judgeFirstEligible(item: { id: string; type_id: string | null; answer: number | null; answer_unknown: boolean }): boolean {
  return item.answer != null && !item.answer_unknown && !judgmentToolInScope(item.type_id, item.id) && judgeFirstInScope(item.id.split('#')[0])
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
    p_help_level: 'independent',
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
