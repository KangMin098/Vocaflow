// apps/web/src/lib/learner/practice-attempt-history.server.ts
// Own saved practice responses only; source/answer/receipt payloads are never read here.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface PracticeAttemptRow { id: string; isCorrect: boolean; respondedAt: string }
export type PracticeAttemptHistory =
  | { state: 'ok'; viewerId: string; rows: PracticeAttemptRow[]; invalidCount: number; beforeCursor?: string; olderCursor?: string; paginationUnconfirmed?: boolean }
  | { state: 'signed_out' }
  | { state: 'unavailable' }
export const PRACTICE_ATTEMPT_COLUMNS = 'id, is_correct, responded_at'
export const PRACTICE_ATTEMPT_LIMIT = 20
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function validTimestamp(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.exec(value)
  if (!m) return false
  const [, y, month, day, hour, minute, second, zone] = m
  return +y! >= 1 && +month! >= 1 && +month! <= 12 && +day! >= 1
    && +day! <= new Date(Date.UTC(+y!, +month!, 0)).getUTCDate()
    && +hour! < 24 && +minute! < 60 && +second! < 60
    && (!zone!.startsWith('+14:') && !zone!.startsWith('-14:') || zone!.endsWith(':00'))
    && Number.isFinite(Date.parse(value))
}

/** Keep the original timestamp: JS Date normalization would discard PostgreSQL microseconds. */
export function parsePracticeHistoryCursor(value: unknown): { timestamp: string; id: string; raw: string } | null {
  if (typeof value !== 'string' || value.length > 100) return null
  const parts = value.split('|')
  if (parts.length !== 2 || !validTimestamp(parts[0]!) || !UUID.test(parts[1]!)) return null
  return { timestamp: parts[0]!, id: parts[1]!.toLowerCase(), raw: value }
}

export function parsePracticeAttemptRows(data: unknown): { rows: PracticeAttemptRow[]; invalidCount: number } | null {
  if (!Array.isArray(data)) return null
  const rows: PracticeAttemptRow[] = []
  let invalidCount = 0
  for (const r of data) {
    const x = r as { id?: unknown; is_correct?: unknown; responded_at?: unknown } | null
    if (x && typeof x.id === 'string' && UUID.test(x.id) && typeof x.is_correct === 'boolean'
      && typeof x.responded_at === 'string' && validTimestamp(x.responded_at)
      && !rows.some((y) => y.id.toLowerCase() === x.id!.toString().toLowerCase())) {
      rows.push({ id: x.id, isCorrect: x.is_correct, respondedAt: x.responded_at })
    } else invalidCount += 1
  }
  return { rows, invalidCount }
}
type HistoryClient = Pick<SupabaseClient, 'from'> & { auth: Pick<SupabaseClient['auth'], 'getUser'> }

export async function readPracticeAttemptHistory(client: HistoryClient, before?: unknown): Promise<PracticeAttemptHistory> {
  let viewerId: string | null
  try {
    const { data, error } = await client.auth.getUser()
    if (error && (error as { name?: string }).name !== 'AuthSessionMissingError') return { state: 'unavailable' }
    viewerId = data?.user?.id ?? null
  } catch { return { state: 'unavailable' } }
  if (!viewerId) return { state: 'signed_out' }
  const cursor = before === undefined ? null : parsePracticeHistoryCursor(before)
  if (before !== undefined && !cursor) return { state: 'unavailable' }
  try {
    let query = client.from('csat_item_attempts').select(PRACTICE_ATTEMPT_COLUMNS)
      .eq('user_id', viewerId).eq('item_role', 'practice').not('dcp_item_id', 'is', null)
    if (cursor) query = query.or(`responded_at.lt.${cursor.timestamp},and(responded_at.eq.${cursor.timestamp},id.lt.${cursor.id})`)
    const { data, error } = await query.order('responded_at', { ascending: false }).order('id', { ascending: false }).limit(PRACTICE_ATTEMPT_LIMIT)
    if (error) return { state: 'unavailable' }
    const parsed = parsePracticeAttemptRows(data)
    if (!parsed || !Array.isArray(data) || data.length > PRACTICE_ATTEMPT_LIMIT) return { state: 'unavailable' }
    const pagination = cursor ? { beforeCursor: cursor.raw } : {}
    // An invalid raw boundary must never be replaced by the previous visible row.
    if (data.length === PRACTICE_ATTEMPT_LIMIT && parsed.invalidCount > 0)
      return { state: 'ok', viewerId, ...parsed, ...pagination, paginationUnconfirmed: true }
    const last = parsed.rows[parsed.rows.length - 1]
    return { state: 'ok', viewerId, ...parsed, ...pagination,
      ...(data.length === PRACTICE_ATTEMPT_LIMIT && last ? { olderCursor: `${last.respondedAt}|${last.id}` } : {}) }
  } catch { return { state: 'unavailable' } }
}
