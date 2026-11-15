// apps/web/src/lib/csat/cause-probe/server.ts
//
// **오답 후속 확인 — 서버 전용 조회 · 채점 · 저장.** 미니 문항의 정답과 힌트 글은 `csat_cause_probe`(서버 전용 표)에만 있고,
// 화면에는 `availability.ts` 의 정답 없는 투영만 간다. 응답은 기존 `learning_task_attempts` 에 행으로 쌓는다(표 · 함수 변경 없음).
//   cause-probe : 미니 문항 응답(help_level independent)
//   cause-retry : 힌트 뒤 다시 풀기(help_level hint — 단계마다 한 행)
// 첫 판단(item-answer)의 「독립 시도」 뜻은 건드리지 않는다 — 이 두 기록은 다른 task_key 다.
import { sheetMarkOf } from '../diagnosis/response-mark'
import type { SupabaseClient } from '@supabase/supabase-js'

import { stableUuid } from '@/lib/knowledge/practice-writer'
import { CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY, openRows, type ProbeRow } from './availability'

type Row = Record<string, unknown>
export type Lookup<T> = { status: 'ok'; value: T } | { status: 'error' }

/** 이 문항의 미니 문항 · 힌트 행(서비스 권한으로 읽는다 — 정답 포함). 실패는 error(빈 목록으로 삼키지 않는다) */
export async function loadProbeRows(admin: SupabaseClient, itemId: string): Promise<Lookup<ProbeRow[]>> {
  const r = await admin.from('csat_cause_probe').select('probe_id,item_id,analysis_version,probe_rev,kind,state,content,answer,target_option,review').eq('item_id', itemId).eq('state', 'open').limit(50)
  if (r.error || !Array.isArray(r.data)) return { status: 'error' }
  return { status: 'ok', value: r.data as unknown as ProbeRow[] }
}

/** 이 학습자가 이 문항 · 이 판단에서 남긴 후속 확인 기록 */
export interface ProbeProgress {
  answeredProbes: Set<string>
  /** 다시 푼 단계들(오름차순) · 맞힌 단계 */
  retrySteps: number[]
  solved: boolean
}
export async function loadProgress(db: SupabaseClient, userId: string, itemId: string, answerMutation: string): Promise<Lookup<ProbeProgress>> {
  const out: ProbeProgress = { answeredProbes: new Set(), retrySteps: [], solved: false }
  const r = await db.from('learning_task_attempts').select('task_key,response,is_correct').eq('user_id', userId).eq('item_ref', itemId).in('task_key', [CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY]).limit(200)
  if (r.error || !Array.isArray(r.data)) return { status: 'error' }
  for (const row of r.data as Row[]) {
    const res = (row.response ?? {}) as Row
    // 이 판단(제출 번호)에 묶인 기록만 — 같은 문항의 다른 판단에서 남긴 것은 세지 않는다
    if (res.answerMutation !== answerMutation) continue
    if (row.task_key === CAUSE_PROBE_TASK_KEY && typeof res.probe_id === 'string') out.answeredProbes.add(res.probe_id)
    if (row.task_key === CAUSE_RETRY_TASK_KEY && Number.isInteger(res.step)) { out.retrySteps.push(res.step as number); if (row.is_correct === true) out.solved = true }
  }
  out.retrySteps.sort((a, b) => a - b)
  return { status: 'ok', value: out }
}

/**
 * 후속 확인 기록의 서버 세션 키 — **응답 한 건마다 제 세션**이다(판단의 세션과도 따로).
 * learning_attempt_submit 은 세션 하나에 공개 한 번 · 시도 하나를 전제로 한다(같은 세션에 두 번째 응답을 넣으면 공개 충돌로 거부 — 2026-11-15 실측 P0001).
 * 또 같은 세션에 도움 수준 'hint' 가 붙으면 첫 독립 시도의 실효 도움 수준이 달라질 수 있다. 판단과의 연결은 응답의 `answerMutation` 으로 한다.
 */
export const causeSessionId = (taskKey: string, deviceSessionId: string, itemId: string, unit: string) => stableUuid(`${taskKey}-session`, `${deviceSessionId}:${itemId}:${unit}`)

export interface CauseSave {
  userId: string
  synthetic: boolean
  deviceSessionId: string
  itemId: string
  analysisVersion: number | null
  taskKey: typeof CAUSE_PROBE_TASK_KEY | typeof CAUSE_RETRY_TASK_KEY
  /** 멱등 키의 재료 — 미니 문항은 probe_id, 다시 풀기는 단계 */
  unit: string
  response: Record<string, unknown>
  isCorrect: boolean
  sec: number | null
  answeredAt: string
}
export type CauseSaveOutcome = 'inserted' | 'duplicate' | 'conflict' | 'error'

/**
 * 후속 확인 응답 한 줄 저장. 멱등 키는 (세션 · 문항 · 단위)에서 만든다 — 같은 미니 문항 · 같은 단계를 다시 보내도 한 행이다.
 * `learning_attempt_submit` 을 그대로 쓴다 — 세션은 응답마다 따로다(causeSessionId).
 */
export async function saveCauseAttempt(db: SupabaseClient, w: CauseSave): Promise<CauseSaveOutcome> {
  const clientSessionId = causeSessionId(w.taskKey, w.deviceSessionId, w.itemId, w.unit)
  const { data, error } = await db.rpc('learning_attempt_submit', {
    p_user: w.userId,
    p_mutation: stableUuid(clientSessionId, `${w.taskKey}:${w.itemId}:${w.unit}`),
    p_reveal_mutation: stableUuid(clientSessionId, `${w.taskKey}-reveal`),
    p_client_session_id: clientSessionId,
    p_activity: 'theater',
    p_phase: 'practice',
    p_item_ref: w.itemId,
    p_help_level: w.taskKey === CAUSE_RETRY_TASK_KEY ? 'hint' : 'independent',
    p_answered_at: w.answeredAt,
    p_synthetic: w.synthetic,
    p_task_key: w.taskKey,
    p_application_id: null,
    p_content_hash: `${w.taskKey}:${w.unit}:av${w.analysisVersion ?? 'none'}`,
    p_response: w.response,
    p_is_correct: w.isCorrect,
    p_sec: w.sec,
  })
  if (error) {
    console.error('[csat-cause-probe] submit failed', (error as { code?: string }).code ?? 'unknown')
    return 'error'
  }
  const o = ((Array.isArray(data) ? data[0] : data) as { outcome?: string } | null)?.outcome
  return o === 'inserted' || o === 'duplicate' || o === 'conflict' ? o : 'error'
}

/** 열린 행 가운데 이 미니 문항(없으면 null) */
export function findMini(rows: readonly ProbeRow[], analysisVersion: number | null, wrongChoice: number | null, probeId: string): ProbeRow | null {
  return openRows(rows, analysisVersion, wrongChoice).find((r) => r.kind !== 'hint' && r.probe_id === probeId) ?? null
}
/** 열린 힌트의 단계 글 */
export function hintSteps(rows: readonly ProbeRow[], analysisVersion: number | null, wrongChoice: number | null): { n: number; text: string }[] {
  return openRows(rows, analysisVersion, wrongChoice).find((r) => r.kind === 'hint')?.content.steps ?? []
}

/**
 * 시험 응답지에서 온 오답의 실제 시점 — 트랙 B 의 규칙과 같다: csat_dx_session.taken_at(날짜) + csat_goal_session_meta.taken_time(시각 · 없으면 그날 12:00 한국 시간).
 * 읽지 못하면 null(지어내지 않는다).
 */
export async function examTakenAt(db: SupabaseClient, userId: string, dxSessionId: string): Promise<string | null> {
  const s = await db.from('csat_dx_session').select('taken_at').eq('id', dxSessionId).eq('user_id', userId).maybeSingle()
  const day = (s.data as Row | null)?.taken_at
  if (s.error || typeof day !== 'string') return null
  const m = await db.from('csat_goal_session_meta').select('taken_time').eq('session_id', dxSessionId).maybeSingle()
  // 메타를 읽지 못하면 시각을 지어내지 않는다(읽지 못하면 칸을 비운다 — read-module §2)
  if (m.error) return null
  const t = (m.data as Row | null)?.taken_time
  const hhmm = typeof t === 'string' && /^\d{2}:\d{2}/.test(t) ? t.slice(0, 5) : '12:00'
  const at = Date.parse(`${day.slice(0, 10)}T${hhmm}:00+09:00`)
  return Number.isFinite(at) ? new Date(at).toISOString() : null
}

/**
 * 시험 응답지에 적힌 그 문항의 확신도 표시(sure · unsure · guess · timeout) — 기출분석에서 다시 묻지 않고 이것을 그대로 쓴다(S7 §1).
 * 본인 회차만 읽는다. 표시가 없거나 읽지 못하면 null.
 * **응답지의 sure 는 표시가 아니다**(열의 기본값 — 표시하지 않은 문항도 sure 로 저장된다). 「확실」 로 읽지 않고 null(「표시 없음」)로 돌려준다(S9 §0-4 · diagnosis/response-mark).
 */
export async function examConfidence(db: SupabaseClient, userId: string, dxSessionId: string, itemId: string): Promise<'sure' | 'unsure' | 'guess' | 'timeout' | null> {
  const s = await db.from('csat_dx_session').select('id').eq('id', dxSessionId).eq('user_id', userId).maybeSingle()
  if (s.error || !s.data) return null
  const r = await db.from('csat_dx_response').select('confidence').eq('session_id', dxSessionId).eq('item_id', itemId).limit(1)
  const v = !r.error && Array.isArray(r.data) ? (r.data[0] as Row | undefined)?.confidence : null
  return sheetMarkOf(v)
}
