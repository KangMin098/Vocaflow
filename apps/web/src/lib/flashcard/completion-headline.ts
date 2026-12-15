// apps/web/src/lib/flashcard/completion-headline.ts
// 완료 제목을 이 판의 결과에 맞춘다 — 늘 같은 「완료됐어요」 대신, 잘 기억한 날과 씨름한 날을 다르게 말한다.
// 결과 판정은 학습자가 누른 평가 수만 쓴다(추정·점수 없음).

export interface RatingCounts { again: number; hard: number; good: number; easy: number }

export function completionHeadline(c: RatingCounts): string {
  const total = c.again + c.hard + c.good + c.easy
  if (total === 0) return '오늘의 학습이 완료됐어요'
  const struggled = c.again + c.hard
  if (struggled === 0) return '모두 기억해 냈어요'
  if (struggled / total >= 0.5) return '어려운 단어와 끝까지 씨름했어요'
  return '오늘의 학습이 완료됐어요'
}

/** 완료 원화 — 씨름한 판(어려움 절반 이상)은 다짐하는 장면, 그 밖은 카드를 안는 장면. 제목과 같은 경계를 쓴다. */
export const COMPLETION_ART = { done: '/art/review-done.webp', struggle: '/art/review-struggle.webp' } as const
export function completionArt(c: RatingCounts): string {
  return completionHeadline(c) === '어려운 단어와 끝까지 씨름했어요' ? COMPLETION_ART.struggle : COMPLETION_ART.done
}
