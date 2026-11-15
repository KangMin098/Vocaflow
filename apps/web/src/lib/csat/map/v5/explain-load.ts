// apps/web/src/lib/csat/map/v5/explain-load.ts
//
// 문항별 설명의 재료 읽기 — 그 학습자의 판단(item-answer)과 후속 확인(cause-probe · cause-retry) 행. 서버 전용 · 읽기만.
// **이 행들은 칸 상태의 재료가 아니다**(설계서 §0-보 — 칸 상태는 입력한 응답지뿐). 여기서 읽은 것은 안내의 「문항별 설명」 에만 쓴다.
// 해석은 트랙 A 의 읽기 함수가 한다(v5/explain.ts → cause-probe/availability · attempts/item-answer). 여기서는 행만 끝까지 읽는다.
// 읽지 못한 것을 「설명 없음」 으로 삼키지 않는다 — error 로 돌려주고 화면이 그렇게 말한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { ITEM_ANSWER_TASK_KEY } from '../../attempts/item-answer'
import { CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY } from '../../cause-probe/availability'
import type { FollowupAttemptRow } from './explain'

const PAGE = 1000
const MAX_PAGES = 30

export type FollowupRead = { status: 'ok'; rows: FollowupAttemptRow[] } | { status: 'error' }

export async function loadFollowupRows(db: SupabaseClient, userId: string): Promise<FollowupRead> {
  const rows: FollowupAttemptRow[] = []
  let cursor: number | null = null
  for (let page = 0; page < MAX_PAGES; page++) {
    let q = db.from('learning_task_attempts').select('id, task_key, item_ref, is_correct, answered_at, response, client_mutation_id')
      .eq('user_id', userId).in('task_key', [ITEM_ANSWER_TASK_KEY, CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY])
    if (cursor !== null) q = q.gt('id', cursor)
    const res = await q.order('id', { ascending: true }).limit(PAGE)
    if (res.error || !Array.isArray(res.data)) return { status: 'error' }
    const got = res.data as (FollowupAttemptRow & { id: number | string })[]
    for (const r of got) rows.push({ task_key: r.task_key, item_ref: r.item_ref, is_correct: r.is_correct, answered_at: String(r.answered_at), response: r.response, client_mutation_id: r.client_mutation_id })
    if (got.length < PAGE) return { status: 'ok', rows }
    const last = Number(got[got.length - 1].id)
    if (!Number.isFinite(last)) return { status: 'error' }
    cursor = last
  }
  return { status: 'error' }
}
