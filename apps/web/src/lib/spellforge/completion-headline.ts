// apps/web/src/lib/spellforge/completion-headline.ts
// SpellForge 완료 제목 — 한 번에 맞힌 수(첫 시도 정답)로만 판을 구분한다(추정·점수 없음).

export function spellCompletionHeadline(correct: number, total: number): string {
  if (total <= 0) return '오늘의 학습이 완료됐어요'
  if (correct >= total) return '모든 철자를 손이 기억했어요'
  if (correct / total < 0.5) return '어려운 철자와 끝까지 씨름했어요'
  return '오늘의 학습이 완료됐어요'
}

/** 완료 원화 — 씨름한 판은 다짐하는 장면(낱말카드와 같은 그림 · 같은 경계). */
export function spellCompletionArt(correct: number, total: number): string {
  return spellCompletionHeadline(correct, total) === '어려운 철자와 끝까지 씨름했어요' ? '/art/review-struggle.webp' : '/art/review-done.webp'
}
