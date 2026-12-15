// apps/web/src/lib/spellforge/completion-headline.ts
// SpellForge 완료 제목 — 한 번에 맞힌 수(첫 시도 정답)로만 판을 구분한다(추정·점수 없음).

export function spellCompletionHeadline(correct: number, total: number): string {
  if (total <= 0) return '오늘의 학습이 완료됐어요'
  if (correct >= total) return '모든 철자를 손이 기억했어요'
  if (correct / total < 0.5) return '어려운 철자와 끝까지 씨름했어요'
  return '오늘의 학습이 완료됐어요'
}
