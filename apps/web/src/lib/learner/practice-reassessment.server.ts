// apps/web/src/lib/learner/practice-reassessment.server.ts
//
// R0 VG-L2-A3 — 「글 연습 재평가」 카드의 읽기(RLS 사용자 세션 · 쓰기 없음 · 새 테이블 없음).
// csat_item_attempts(본인 · item_role=practice · dcp_item_id 있음)의 text_id 는 grade_dcp_item 이 저장한 **기사 id** 다
// (article_practice_receipt_capture 주석). 그중 library_articles 에서 실제 기사로 확인된 id 만 남긴다 — 구문(DCP) 연습 등은 빠진다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

import { buildPracticeReassessment, type ReassessmentAttempt, type ReassessmentComparison } from './practice-reassessment'

export const REASSESSMENT_ATTEMPT_LIMIT = 500

export type PracticeReassessmentRead =
  | { state: 'ok'; viewerId: string; comparison: ReassessmentComparison | null }
  | { state: 'signed_out' }
  | { state: 'unavailable' }

type ReadClient = Pick<SupabaseClient, 'from'> & { auth: Pick<SupabaseClient['auth'], 'getUser'> }

export async function readPracticeReassessment(client: ReadClient): Promise<PracticeReassessmentRead> {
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
      .select('id, text_id, dcp_item_id, is_correct, responded_at')
      .eq('user_id', viewerId)
      .eq('item_role', 'practice')
      .not('dcp_item_id', 'is', null)
      .not('text_id', 'is', null)
      .order('responded_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(REASSESSMENT_ATTEMPT_LIMIT)
    if (error || !Array.isArray(data)) return { state: 'unavailable' }
    const attempts: ReassessmentAttempt[] = []
    for (const r of data as Array<Record<string, unknown>>) {
      if (typeof r.id === 'string' && typeof r.text_id === 'string' && typeof r.dcp_item_id === 'string'
        && typeof r.is_correct === 'boolean' && typeof r.responded_at === 'string') {
        attempts.push({ id: r.id, articleId: r.text_id, itemId: r.dcp_item_id, isCorrect: r.is_correct, respondedAt: r.responded_at })
      }
    }
    const ids = [...new Set(attempts.map((a) => a.articleId))]
    if (ids.length < 2) return { state: 'ok', viewerId, comparison: null }
    const { data: arts, error: artErr } = await client.from('library_articles').select('id, title').in('id', ids)
    if (artErr || !Array.isArray(arts)) return { state: 'unavailable' }
    const titles = new Map<string, string>()
    for (const a of arts as Array<{ id?: unknown; title?: unknown }>) {
      if (typeof a.id === 'string') titles.set(a.id, typeof a.title === 'string' ? a.title : '')
    }
    const articleAttempts = attempts.filter((a) => titles.has(a.articleId))
    const named = new Map([...titles].filter(([, t]) => t.trim() !== ''))
    return { state: 'ok', viewerId, comparison: buildPracticeReassessment(articleAttempts, named) }
  } catch {
    return { state: 'unavailable' }
  }
}
