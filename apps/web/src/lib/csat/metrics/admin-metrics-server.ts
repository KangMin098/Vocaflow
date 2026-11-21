// apps/web/src/lib/csat/metrics/admin-metrics-server.ts
//
// B8 관리자 지표 — 행을 읽어 순수 함수(`attempts/metrics` · `metrics/within-learner`)에 넘긴다. 읽기 전용.
// 읽는 법은 `scripts/csat/item-answer-metrics.mjs` 와 같다(같은 표 · 같은 도입 시각 · 같은 판단 먼저 대상).
// ⚠️ 호출 전에 requireAdmin — 서비스 롤 클라이언트를 받는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { computeItemAnswerMetrics, type ItemAnswerMetrics, type MetricAttempt, type MetricSession } from '../attempts/metrics'
import { isKiceExam } from '../exam-id'
import { FIRST_JUDGMENT_TYPES } from '../judgment/pilot'
import { compareWithinLearner, type WithinLearnerComparison } from './within-learner'

/** 판단 먼저가 main 에 들어간 시각(2026-11-14 16:05 KST) — 이 앞의 해설 열람은 건너뛰기로 세지 않는다 */
export const METRICS_SINCE = '2026-11-14T07:05:00.000Z'
const TASK = 'item-answer'
const PAGE = 1000

export interface CsatAdminMetrics {
  since: string
  includeSynthetic: boolean
  read: { firstAttempts: number; malformed: number; sessions: number; trapRows: number }
  metrics: ItemAnswerMetrics
  within: WithinLearnerComparison
}

type Row = Record<string, unknown>
// 표 이름을 문자열로 넘기므로 생성 타입을 거치지 않는 느슨한 클라이언트로 읽는다
type LooseClient = SupabaseClient

async function readAll(db: LooseClient, table: string, columns: string, keyColumn: string, eq: [string, string], gte?: [string, string]): Promise<Row[]> {
  const out: Row[] = []
  let cursor: string | number | null = null
  for (;;) {
    let q = db.from(table).select(columns).eq(eq[0], eq[1])
    if (gte) q = q.gte(gte[0], gte[1])
    if (cursor != null) q = q.gt(keyColumn, cursor)
    const { data, error } = await q.order(keyColumn, { ascending: true }).limit(PAGE)
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`)
    const rows = (data ?? []) as unknown as Row[]
    out.push(...rows)
    if (rows.length < PAGE) return out
    cursor = rows[rows.length - 1][keyColumn] as string | number
  }
}

async function readIn(db: LooseClient, table: string, columns: string, column: string, values: readonly string[]): Promise<Row[]> {
  const out: Row[] = []
  for (let i = 0; i < values.length; i += 150) {
    const { data, error } = await db.from(table).select(columns).in(column, values.slice(i, i + 150)).limit(PAGE)
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`)
    const rows = (data ?? []) as unknown as Row[]
    if (rows.length >= PAGE) throw new Error(`${table} 한 묶음이 ${PAGE}행 상한에 닿았다`)
    out.push(...rows)
  }
  return out
}

export async function readCsatAdminMetrics(client: SupabaseClient<never> | SupabaseClient, opts: { includeSynthetic?: boolean } = {}): Promise<CsatAdminMetrics> {
  const db = client as unknown as LooseClient
  const includeSynthetic = opts.includeSynthetic === true
  const first = await readAll(db, 'learning_first_attempts', 'attempt_id, user_id, item_ref, phase, is_correct, help_level, synthetic, answered_at', 'attempt_id', ['task_key', TASK])
  const raw = await readIn(db, 'learning_task_attempts', 'id, response, sec', 'id', first.map((r) => String(r.attempt_id)))
  const rawById = new Map(raw.map((r) => [String(r.id), r]))
  let malformed = 0
  const attempts: MetricAttempt[] = []
  for (const r of first) {
    const x = rawById.get(String(r.attempt_id))
    const resp = (x?.response ?? null) as { choice?: unknown; origin?: unknown; src?: unknown } | null
    const phase = r.phase
    if (!x || !resp || typeof resp.choice !== 'number' || (resp.origin !== 'app' && resp.origin !== 'exam') || typeof r.is_correct !== 'boolean'
      || (phase !== 'practice' && phase !== 'transfer' && phase !== 'delayed')) { malformed++; continue }
    attempts.push({
      userId: String(r.user_id), itemRef: String(r.item_ref), phase, isCorrect: r.is_correct, independent: r.help_level === 'independent',
      synthetic: r.synthetic === true, choice: resp.choice, origin: resp.origin, src: typeof resp.src === 'string' && resp.src ? resp.src : null,
      sec: typeof x.sec === 'number' ? x.sec : null, answeredAt: new Date(String(r.answered_at)).toISOString(),
    })
  }

  const sessionRows = await readAll(db, 'learning_sessions', 'id, user_id, item_ref, help_level, synthetic, started_at', 'id', ['activity', 'theater'], ['started_at', METRICS_SINCE])
  const sessions: MetricSession[] = sessionRows.map((r) => ({
    userId: String(r.user_id), itemRef: String(r.item_ref), helpLevel: typeof r.help_level === 'string' ? r.help_level : null,
    synthetic: r.synthetic === true, startedAt: new Date(String(r.started_at)).toISOString(),
  }))

  const itemIds = [...new Set([...attempts.flatMap((a) => (a.src ? [a.itemRef, a.src] : [a.itemRef])), ...sessions.map((s) => s.itemRef)])]
  const typeRows = itemIds.length ? await readIn(db, 'csat_items', 'id, type_id', 'id', itemIds) : []
  const typeOf = new Map(typeRows.map((r) => [String(r.id), String(r.type_id)]))
  const judgeable = (id: string) => isKiceExam(id.split('#')[0]) && typeOf.has(id) && !FIRST_JUDGMENT_TYPES.has(typeOf.get(id) as string)
  const trapRows = itemIds.length ? await readIn(db, 'csat_dx_option_trap', 'item_id, option_no, trap_key', 'item_id', itemIds) : []
  const traps = new Map(trapRows.map((r) => [`${String(r.item_id)}:${String(r.option_no)}`, String(r.trap_key)]))

  return {
    since: METRICS_SINCE,
    includeSynthetic,
    read: { firstAttempts: first.length, malformed, sessions: sessions.length, trapRows: trapRows.length },
    metrics: computeItemAnswerMetrics({ attempts, sessions, traps, judgeable, since: METRICS_SINCE, includeSynthetic }),
    within: compareWithinLearner({ attempts, typeOf: (id) => typeOf.get(id), includeSynthetic }),
  }
}
