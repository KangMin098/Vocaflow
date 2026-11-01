// apps/web/src/lib/learner/r0-single-mc-store.ts
//
// R0 단일 객관식 영수증 저장소(T-0367) — 기존 G2 원자 경로만 쓴다. 새 표 · 새 SQL 없음.
//   쓰기 = practice-writer 의 g2Writer(db, { atomic: true }).record → learning_attempt_submit(세션 · 변경 2 · 시도 1, 한 트랜잭션).
//   selectWriter(env) · directWriter 로 넘어가지 않는다(환경 변수 되돌림 · 직접 INSERT 경로 없음).
//   읽기 = learning_task_attempts 를 **검증된 user_id** + 결정론 mutation id / 과제 이름공간으로만 거른다.
//
// 이 파일은 서비스 권한 클라이언트를 받는다 — 서버에서 인증 · 자료 · 자격 검사가 끝난 뒤에만 만든다(r0-single-mc-server).
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { g2Writer, type AttemptWrite, type WriteOutcome } from '@/lib/knowledge/practice-writer'

/** 저장된 시도 행에서 영수증 검증에 쓰는 칸만 */
export interface StoredAttemptRow {
  item_ref: unknown
  task_key: unknown
  /** 저장 당시의 자료 해시(불변) — 재전송 · 충돌 정리에서 현재 목록 해시와 비교한다 */
  content_hash: unknown
  phase: unknown
  help_level: unknown
  is_correct: unknown
  answered_at: unknown
  synthetic: unknown
  application_id: unknown
  response: unknown
}

export interface R0McStore {
  /** 원자 제출 한 번 — 결과는 inserted · duplicate · conflict. 예외 = 결과 모름(자동 재시도 금지) */
  submit(w: AttemptWrite): Promise<WriteOutcome>
  /** 자기 행 하나(user_id + client_mutation_id). 없으면 null. 조회 실패는 예외 */
  readOwn(a: { userId: string; clientMutationId: string }): Promise<StoredAttemptRow | null>
  /** 자기 이력(user_id + task_key) — 조회 실패는 예외 */
  listOwn(a: { userId: string; taskKey: string; limit: number }): Promise<StoredAttemptRow[]>
}

const COLUMNS = 'item_ref, task_key, content_hash, phase, help_level, is_correct, answered_at, synthetic, application_id, response'

export function createR0McStore(db: SupabaseClient): R0McStore {
  const writer = g2Writer(db, { atomic: true })
  return {
    // 원자 경로의 reveal 은 쓰지 않는다(null) — record 가 learning_attempt_submit 한 번으로 세션까지 연다
    submit: (w) => writer.record(w, null),
    async readOwn({ userId, clientMutationId }) {
      const { data, error } = await db
        .from('learning_task_attempts')
        .select(COLUMNS)
        .eq('user_id', userId)
        .eq('client_mutation_id', clientMutationId)
        .maybeSingle()
      if (error) throw new Error('r0 receipt read failed')
      return (data as StoredAttemptRow | null) ?? null
    },
    async listOwn({ userId, taskKey, limit }) {
      const { data, error } = await db
        .from('learning_task_attempts')
        .select(COLUMNS)
        .eq('user_id', userId)
        .eq('task_key', taskKey)
        .order('answered_at', { ascending: false })
        .limit(limit)
      if (error || !Array.isArray(data)) throw new Error('r0 receipt history read failed')
      return data as StoredAttemptRow[]
    },
  }
}
