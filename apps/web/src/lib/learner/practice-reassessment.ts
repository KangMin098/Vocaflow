// apps/web/src/lib/learner/practice-reassessment.ts
//
// R0 VG-L2-A3 — 「글 연습 재평가」 비교 로직(순수). 기준선 = 학습자가 처음 연습한 글, 비교 = 가장 최근에 연습한 **다른**(그 전에 연습하지 않은) 글.
// 입력은 서버 채점된 기사 연습 응답(csat_item_attempts · item_role=practice · text_id=기사 id)만이다 — 측정 계약(measurement-contract.ts)의
// reading.performance = server_graded_item. 노출 · 다시 보기(강의 · 정답 열람 · 영수증 다시 보기)는 이 표에 들어오지 않는다.
// 같은 문항의 다시 풀기는 피드백을 본 뒤의 도움 받은 수행이므로 **문항마다 첫 응답만** 센다.
// 숫자로 향상 · 실력 변화를 주장하지 않는다 — 문항 수가 적으면 「근거 부족」, 충분해도 「한 번의 비교」 라고만 말한다.

export interface ReassessmentAttempt {
  id: string
  articleId: string
  itemId: string
  isCorrect: boolean
  respondedAt: string
}

export interface ReassessmentSide {
  articleId: string
  title: string | null
  correct: number
  total: number
  firstAt: string
  lastAt: string
}

export type ReassessmentUncertainty =
  | { kind: 'insufficient'; minItems: number; smallestTotal: number }
  | { kind: 'single_comparison' }

export interface ReassessmentComparison {
  baseline: ReassessmentSide
  latest: ReassessmentSide
  uncertainty: ReassessmentUncertainty
  /** 비교 글을 처음 연습한 시각이 기준선 글의 첫 연습 뒤이고, 기준선과 다른 글이다 */
  unseen: true
}

/** 한쪽이라도 첫 응답 문항이 이보다 적으면 「근거 부족」 */
export const REASSESSMENT_MIN_ITEMS = 5

function firstPerItem(attempts: ReassessmentAttempt[]): ReassessmentAttempt[] {
  const seen = new Set<string>()
  const out: ReassessmentAttempt[] = []
  for (const a of attempts) {
    if (seen.has(a.itemId)) continue
    seen.add(a.itemId)
    out.push(a)
  }
  return out
}

function compareTime(a: ReassessmentAttempt, b: ReassessmentAttempt): number {
  const d = Date.parse(a.respondedAt) - Date.parse(b.respondedAt)
  return d !== 0 ? d : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

function side(articleId: string, rows: ReassessmentAttempt[], titles: ReadonlyMap<string, string>): ReassessmentSide {
  const firsts = firstPerItem(rows)
  return {
    articleId,
    title: titles.get(articleId) ?? null,
    correct: firsts.filter((r) => r.isCorrect).length,
    total: firsts.length,
    firstAt: rows[0]!.respondedAt,
    lastAt: rows[rows.length - 1]!.respondedAt,
  }
}

/**
 * 기준선 대비 비교를 만든다. 서로 다른 연습 글이 2개 미만이면 null(카드를 숨긴다).
 * 시각을 읽지 않는다 — 입력 시각만 쓴다.
 */
export function buildPracticeReassessment(
  attempts: readonly ReassessmentAttempt[],
  titles: ReadonlyMap<string, string> = new Map(),
): ReassessmentComparison | null {
  const valid = attempts.filter((a) => a.articleId && a.itemId && Number.isFinite(Date.parse(a.respondedAt)))
  const sorted = [...valid].sort(compareTime)
  const byArticle = new Map<string, ReassessmentAttempt[]>()
  for (const a of sorted) {
    const list = byArticle.get(a.articleId)
    if (list) list.push(a)
    else byArticle.set(a.articleId, [a])
  }
  if (byArticle.size < 2) return null
  // 기준선 = 첫 응답이 가장 이른 글
  const baselineId = sorted[0]!.articleId
  // 비교 = 마지막 응답이 가장 늦은, 기준선이 아닌 글(그 글의 첫 응답은 기준선 첫 응답 뒤 — 정렬상 항상 성립)
  let latestId: string | null = null
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    if (sorted[i]!.articleId !== baselineId) {
      latestId = sorted[i]!.articleId
      break
    }
  }
  if (!latestId) return null
  const baseline = side(baselineId, byArticle.get(baselineId)!, titles)
  const latest = side(latestId, byArticle.get(latestId)!, titles)
  const smallestTotal = Math.min(baseline.total, latest.total)
  const uncertainty: ReassessmentUncertainty =
    smallestTotal < REASSESSMENT_MIN_ITEMS
      ? { kind: 'insufficient', minItems: REASSESSMENT_MIN_ITEMS, smallestTotal }
      : { kind: 'single_comparison' }
  return { baseline, latest, uncertainty, unseen: true }
}
