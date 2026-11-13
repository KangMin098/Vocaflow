// apps/web/src/lib/flashcard/next-review-summary.ts
//
// 세션이 끝난 뒤 「다음에 무엇을 언제 복습하나」 — 이번 세션에서 FSRS applyReview 가 실제로 계산한
// 다음 복습 시각(nextReviewAt)과 안정도 변화(stabilityDelta)만으로 요약한다. 저장하지 않는다(화면 계산).
// D/S 수치는 노출하지 않고 시점 묶음과 단어로만 말한다(§17 안티패턴 2).

export interface RatedReview {
  word: string
  nextReviewAt: Date | null
  /** applyReview 의 stabilityDelta — 양수면 이번 평가로 기억이 더 오래 버틴다. */
  stabilityDelta: number
}

export type NextReviewBucketId = 'today' | 'tomorrow' | 'week' | 'later'

export interface NextReviewBucket {
  id: NextReviewBucketId
  label: string
  words: string[]
}

export interface NextReviewSummary {
  buckets: NextReviewBucket[]
  /** 이번 평가로 안정도가 늘어난 단어 수 */
  strengthened: number
  total: number
}

const LABELS: Record<NextReviewBucketId, string> = {
  today: '오늘 다시',
  tomorrow: '내일',
  week: '2~7일 안',
  later: '일주일 뒤',
}

const DAY_MS = 24 * 60 * 60 * 1000

function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function bucketOf(due: Date, now: Date): NextReviewBucketId {
  const days = Math.round((startOfLocalDay(due) - startOfLocalDay(now)) / DAY_MS)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days <= 7) return 'week'
  return 'later'
}

/** 같은 단어가 여러 번 평가되면(다시 학습) 마지막 평가만 센다. 빈 버킷은 뺀다. */
export function summarizeNextReviews(reviews: RatedReview[], now: Date): NextReviewSummary {
  const latest = new Map<string, RatedReview>()
  for (const r of reviews) latest.set(r.word, r)
  const order: NextReviewBucketId[] = ['today', 'tomorrow', 'week', 'later']
  const byId = new Map<NextReviewBucketId, string[]>(order.map((id) => [id, []]))
  let strengthened = 0
  let total = 0
  for (const r of latest.values()) {
    if (!r.nextReviewAt || Number.isNaN(r.nextReviewAt.getTime())) continue
    total += 1
    if (r.stabilityDelta > 0) strengthened += 1
    byId.get(bucketOf(r.nextReviewAt, now))!.push(r.word)
  }
  return {
    buckets: order
      .map((id) => ({ id, label: LABELS[id], words: byId.get(id)! }))
      .filter((b) => b.words.length > 0),
    strengthened,
    total,
  }
}
