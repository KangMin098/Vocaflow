// apps/web/src/lib/library/rights-review.ts
// 권리 표지(curation_metadata.rights_review) — 관리자 목록 필터·배지용 순수 로직.
// 표지는 scripts/lcp/rights-review/mark.mjs 가 단다(사용자 결정 2026-12-04). 화면 노출에는 쓰지 않는다.

export type RightsReviewAction = 'hide_before_public_launch' | 'keep_takedown_on_request'

export interface RightsReview {
  kr_protected?: boolean
  action?: string
  free_from?: string
  evidence?: string | null
  marked_at?: string
}

/** 필터 값 — 'none' 은 표지 없음 */
export type RightsReviewFilter = 'all' | RightsReviewAction | 'none'

export const RIGHTS_REVIEW_LABEL: Record<RightsReviewAction, string> = {
  hide_before_public_launch: '공개 전 숨김',
  keep_takedown_on_request: '요청 시 내림',
}

export function rightsReviewAction(review: RightsReview | null | undefined): RightsReviewAction | null {
  const a = review?.action
  return a === 'hide_before_public_launch' || a === 'keep_takedown_on_request' ? a : null
}

export function matchesRightsReviewFilter(review: RightsReview | null | undefined, filter: RightsReviewFilter): boolean {
  if (filter === 'all') return true
  const a = rightsReviewAction(review)
  return filter === 'none' ? a === null : a === filter
}

export function countRightsReview(rows: ReadonlyArray<{ rights_review?: RightsReview | null }>): Record<RightsReviewAction | 'none', number> {
  const out = { hide_before_public_launch: 0, keep_takedown_on_request: 0, none: 0 }
  for (const r of rows) out[rightsReviewAction(r.rights_review) ?? 'none']++
  return out
}

/** 배지 문구 — 표지 없으면 null */
export function rightsReviewBadge(review: RightsReview | null | undefined): string | null {
  const a = rightsReviewAction(review)
  if (!a) return null
  const year = review?.free_from?.slice(0, 4)
  return year ? `${RIGHTS_REVIEW_LABEL[a]} · ${year}~` : RIGHTS_REVIEW_LABEL[a]
}
