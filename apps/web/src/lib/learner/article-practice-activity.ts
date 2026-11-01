// apps/web/src/lib/learner/article-practice-activity.ts
//
// 최근 활동의 「읽기 연습」 칸 — 본인 기사 연습 시도(csat_item_attempts)를 서버에서 읽어 화면 칸으로 바꾼다.
//
// 검증된 스키마(2026-11-01 v2.1):
//   · attempts.text_id 는 기사 연습이면 **기사 ref_id** 다 — 개인 texts FK 가 아니다. /text/{id} 로 추정하지 않는다.
//   · csat_dcp_items 는 관리자 RLS 라 직접 조인하지 않는다. 기존 인증 RPC article_practice_items(p_article_id)
//     (행 **배열** · 공개/저작권/현재성/채점 가능을 RPC 가 본다)가 돌려준 행 id 와 시도의 dcp_item_id 가 맞을 때만 기사 연습이다.
//   · 제목은 검증된 id(≤5)만 library_articles 에서 한 번에 — 공개 · 저작권 안전 필터를 명시한다(권한이 높아도).
// RPC 의 공개 payload 는 여기서 버린다 — 문항 · 답 · 오류 원인은 화면으로 가지 않는다.
// 검증 실패 · 결측 · 고아 참조는 「연습 기록」 일반 칸(이동 없음)으로 남긴다. 기록을 지우거나 제목을 지어내지 않는다.
// 이동은 /practice/article/{id} — **새 연습을 다시 여는 것**이지 지난 결과를 복원하는 것이 아니다.

import type { SupabaseClient } from '@supabase/supabase-js'

/** 화면 칸 한 개분 — 이 객체만 클라이언트로 간다. */
export interface ArticlePracticeActivity {
  /** `pa:` 접두 + 시도 id — 다른 원천 id 와 겹치지 않는다 */
  id: string
  kind: 'reading_practice' | 'practice_record'
  /** 검증된 기사의 정확한 제목. 검증 못 했으면 null(지어내지 않는다) */
  articleTitle: string | null
  /** 검증된 기사 연습만 — 다시 연습 열기 */
  href: string | null
  isCorrect: boolean
  respondedAt: string
}

export interface AttemptRow {
  id: string
  text_id: string | null
  dcp_item_id: string | null
  is_correct: boolean
  responded_at: string
}

/** 읽는 열 — answer/error_cause/item_role/question_id 는 읽지 않는다 */
export const ATTEMPT_COLUMNS = 'id, text_id, dcp_item_id, is_correct, responded_at'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 시도들의 서로 다른 기사 후보 id(시도 순서 유지 · UUID 만). 시도 수가 상한이라 최대 그 수. */
export function candidateArticleIds(attempts: readonly AttemptRow[]): string[] {
  const out: string[] = []
  for (const a of attempts) {
    if (a.text_id && a.dcp_item_id && UUID.test(a.text_id) && !out.includes(a.text_id)) out.push(a.text_id)
  }
  return out
}

/** RPC 결과(행 배열)에서 문항 id 만 — payload 는 버린다. 배열이 아니면 검증 실패로 본다(null). */
export function rpcItemIds(data: unknown): Set<string> | null {
  if (!Array.isArray(data)) return null
  const ids = new Set<string>()
  for (const row of data) {
    const id = (row as { id?: unknown } | null)?.id
    if (typeof id === 'string') ids.add(id)
  }
  return ids
}

/** 순수 투영 — 검증된 (기사 → 문항 id) 와 제목으로 시도마다 칸을 만든다. 접지 않는다(시도 하나 = 칸 하나). */
export function projectArticlePractice(
  attempts: readonly AttemptRow[],
  validItems: ReadonlyMap<string, ReadonlySet<string>>,
  titles: ReadonlyMap<string, string>,
): ArticlePracticeActivity[] {
  return attempts.map((a) => {
    const ok = !!a.text_id && !!a.dcp_item_id && !!validItems.get(a.text_id)?.has(a.dcp_item_id)
    const title = ok ? titles.get(a.text_id as string) ?? null : null
    const verified = ok && title !== null
    return {
      id: `pa:${a.id}`,
      kind: verified ? 'reading_practice' : 'practice_record',
      articleTitle: verified ? title : null,
      href: verified ? `/practice/article/${a.text_id}` : null,
      isCorrect: a.is_correct,
      respondedAt: a.responded_at,
    }
  })
}

export interface ArticlePracticeRead {
  items: ArticlePracticeActivity[]
  /** 시도 · 검증 · 제목 중 하나라도 못 읽었다 — 「일부를 못 불러왔어요」. 기존 기록은 그대로 둔다 */
  partial: boolean
}

/**
 * 본인 시도 limit 건 → 서로 다른 기사마다 RPC 한 번(≤limit) → 검증된 id 만 제목 한 번.
 * user 는 호출측이 auth.getUser 로 확인한 본인이다.
 */
export async function readArticlePractice(client: SupabaseClient, userId: string, limit: number): Promise<ArticlePracticeRead> {
  const attempts = await client
    .from('csat_item_attempts')
    .select(ATTEMPT_COLUMNS)
    .eq('user_id', userId)
    .order('responded_at', { ascending: false })
    .limit(limit)
  if (attempts.error) return { items: [], partial: true }
  const rows = ((attempts.data ?? []) as AttemptRow[]).filter((r) => !!r.responded_at)
  let partial = false

  const ids = candidateArticleIds(rows).slice(0, limit)
  const validItems = new Map<string, Set<string>>()
  await Promise.all(
    ids.map(async (articleId) => {
      const { data, error } = await client.rpc('article_practice_items', { p_article_id: articleId })
      const itemIds = error ? null : rpcItemIds(data)
      if (itemIds === null) {
        partial = true
        return
      }
      validItems.set(articleId, itemIds)
    }),
  )

  const validated = ids.filter((id) => rows.some((r) => r.text_id === id && r.dcp_item_id && validItems.get(id)?.has(r.dcp_item_id)))
  const titles = new Map<string, string>()
  if (validated.length > 0) {
    const { data, error } = await client
      .from('library_articles')
      .select('id, title')
      .in('id', validated)
      .eq('status', 'published')
      .eq('copyright_safe_in_kr', true)
    if (error) partial = true
    else for (const r of (data ?? []) as { id: string; title: string | null }[]) if (r.title) titles.set(r.id, r.title)
  }

  return { items: projectArticlePractice(rows, validItems, titles), partial }
}
