// apps/web/src/lib/learner/practice-attempt-history.server.ts
//
// T-0508 — 「지난 응답」 다시 찾기(/practice). 연습을 떠난 뒤에도 내가 남긴 응답을 찾아 **저장된 그때의 피드백**(/practice/receipt/{id})을
// 다시 열게 한다 — 새 연습을 시작하는 것이 아니다(새 연습은 기존 article-practice-activity 의 계약 그대로).
//
// 읽는 것: 서버가 확인한 지금 사용자의 csat_item_attempts — user_id 명시 · item_role = practice · dcp_item_id 있음 · 최신 20개,
//   열은 id · is_correct · responded_at 만. 기사 연습 말고도 다른 DCP 연습이 섞일 수 있으므로 화면은 「지난 응답」 으로만 부른다
//   (기사 제목 · 영수증 유무를 짐작하지 않는다 — 그건 기록 화면의 읽기 RPC 가 정한다).
// 하지 않는 것: 영수증 표 직접 조회 · 행마다 영수증 RPC · 지금 답 · 다시 채점 · 쓰기. 읽기 오류는 「없음」 과 다르다.
// 신원: 세션 없음만 signed_out. 그 밖의 신원 확인 실패(오류 · 거절 · user 와 함께 온 오류)는 unavailable — 손님 · 빈 기록으로 바꾸지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

export interface PracticeAttemptRow {
  id: string
  isCorrect: boolean
  respondedAt: string
}

export type PracticeAttemptHistory =
  | { state: 'ok'; viewerId: string; rows: PracticeAttemptRow[]; invalidCount: number }
  | { state: 'signed_out' }
  | { state: 'unavailable' }

/** 읽는 열 — 이 셋만(문항 · 답 · 원인 · 글 참조는 읽지 않는다) */
export const PRACTICE_ATTEMPT_COLUMNS = 'id, is_correct, responded_at'
export const PRACTICE_ATTEMPT_LIMIT = 20

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 행 검증 — id(uuid) · 정오(불리언) · 시각(해석 가능)이 모두 맞는 행만. 깨진 행은 세기만 하고 지어내지 않는다 */
export function parsePracticeAttemptRows(data: unknown): { rows: PracticeAttemptRow[]; invalidCount: number } | null {
  if (!Array.isArray(data)) return null
  const rows: PracticeAttemptRow[] = []
  let invalidCount = 0
  for (const r of data) {
    const x = r as { id?: unknown; is_correct?: unknown; responded_at?: unknown } | null
    if (
      x && typeof x.id === 'string' && UUID.test(x.id) &&
      typeof x.is_correct === 'boolean' &&
      typeof x.responded_at === 'string' && !Number.isNaN(Date.parse(x.responded_at)) &&
      !rows.some((y) => y.id === x.id)
    ) {
      rows.push({ id: x.id, isCorrect: x.is_correct, respondedAt: x.responded_at })
    } else {
      invalidCount += 1
    }
  }
  return { rows, invalidCount }
}

type HistoryClient = Pick<SupabaseClient, 'from'> & { auth: Pick<SupabaseClient['auth'], 'getUser'> }

export async function readPracticeAttemptHistory(client: HistoryClient): Promise<PracticeAttemptHistory> {
  let viewerId: string | null
  try {
    const { data, error } = await client.auth.getUser()
    if (error && (error as { name?: string }).name !== 'AuthSessionMissingError') return { state: 'unavailable' }
    viewerId = data?.user?.id ?? null
  } catch {
    return { state: 'unavailable' }
  }
  if (!viewerId) return { state: 'signed_out' }
  try {
    const { data, error } = await client
      .from('csat_item_attempts')
      .select(PRACTICE_ATTEMPT_COLUMNS)
      .eq('user_id', viewerId)
      .eq('item_role', 'practice')
      .not('dcp_item_id', 'is', null)
      .order('responded_at', { ascending: false })
      .limit(PRACTICE_ATTEMPT_LIMIT)
    if (error) return { state: 'unavailable' }
    const parsed = parsePracticeAttemptRows(data)
    if (!parsed) return { state: 'unavailable' }
    return { state: 'ok', viewerId, rows: parsed.rows, invalidCount: parsed.invalidCount }
  } catch {
    return { state: 'unavailable' }
  }
}
