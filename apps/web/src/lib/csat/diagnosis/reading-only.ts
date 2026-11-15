// apps/web/src/lib/csat/diagnosis/reading-only.ts
//
// 「독해만 넣은 응답지」 를 기존(v4) 진단 · 시험 기록 · 지도의 입력에서 뺀다(S8 §1-4).
//   목표 도달 관리(v5)의 응답지 입력은 「독해만(18~45)」 을 받는다. 그 기록도 기존 표(csat_dx_session · csat_dx_response)에 한 회로 저장되는데,
//   듣기 1~17번이 비어 있어 v4 는 「듣기를 다 틀린 시험」 으로 읽는다. 범위 표시는 csat_goal_session_meta.scope = 'reading' 에 있다.
//   v4 의 계산 규칙은 바꾸지 않는다 — 그 기록을 v4 입력에서 빼기만 한다. 범위 표시가 없는 기존 기록(부가 정보 행이 없거나 scope = full)은 그대로 들어간다.
//   v5(lib/csat/map/v5/load.ts)는 이 모듈을 쓰지 않는다 — 범위를 읽어 듣기 문항만 뺀다.

import type { SupabaseClient } from '@supabase/supabase-js'

const LIMIT = 1000
/** 표가 아직 없는 환경(마이그레이션 전)의 오류 — 그 환경에는 독해만 넣은 기록이 있을 수 없다 */
const tableMissing = (e: { code?: string | null }) => e.code === '42P01' || e.code === 'PGRST205'

/** 그 학습자의 「독해만 넣은」 시험 기록 id. 조회 실패는 빈 집합으로 삼키지 않는다(표가 없는 경우만 빈 집합) */
export async function loadReadingOnlySessionIds(db: SupabaseClient, userId: string): Promise<Set<string>> {
  const { data, error } = await db.from('csat_goal_session_meta').select('session_id').eq('user_id', userId).eq('scope', 'reading').limit(LIMIT)
  if (error) {
    if (tableMissing(error)) return new Set()
    throw new Error(`응답지 범위 조회 실패: ${error.message}`)
  }
  const rows = (data ?? []) as { session_id: string }[]
  if (rows.length >= LIMIT) throw new Error('응답지 범위 조회가 잘렸어요')
  return new Set(rows.map((r) => r.session_id))
}

/** v4 입력에서 독해만 넣은 기록을 뺀다. 집합이 비면 받은 배열을 그대로 돌려준다(기존 기록은 영향 없음) */
export function dropReadingOnly<T extends { id: string }>(rows: T[], readingOnly: ReadonlySet<string>): T[] {
  return readingOnly.size === 0 ? rows : rows.filter((r) => !readingOnly.has(r.id))
}
