// apps/web/src/app/(main)/diagnostic/history/read-history.ts
//
// 진단 history 읽기 — 읽지 못한 것(인증 조회 실패 · 조회 오류 · throw · 배열 아닌 결과)을
// 「기록 없음」([])과 섞지 않는다. 빈 배열은 조회가 실제로 성공했을 때만 나온다. 읽기만 한다.

import { createClient } from '@/lib/supabase/server'

export type DiagnosticHistoryRead =
  | { status: 'ok'; snapshots: unknown[] }
  | { status: 'signed_out' }
  | { status: 'unavailable' }

export async function readDiagnosticHistory(): Promise<DiagnosticHistoryRead> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()
    // 세션이 없을 뿐(AuthSessionMissingError)이면 기존 비로그인 흐름. 그 밖의 인증 오류는 누구인지 모르는 것이다.
    if (authError && authError.name !== 'AuthSessionMissingError') return { status: 'unavailable' }
    if (!user) return { status: 'signed_out' }

    const { data, error } = await supabase
      .from('user_level_snapshots')
      .select(
        'id, v_level, previous_v_level, v_level_delta, taken_reason, taken_at, snapshot_type, triggered_by, v_level_meta, snapshot_meta',
      )
      .eq('user_id', user.id)
      .order('taken_at', { ascending: false })
    if (error || !Array.isArray(data)) return { status: 'unavailable' }
    return { status: 'ok', snapshots: data }
  } catch {
    return { status: 'unavailable' }
  }
}
