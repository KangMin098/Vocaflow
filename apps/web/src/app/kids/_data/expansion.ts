// apps/web/src/app/kids/_data/expansion.ts
import type { KidsUnitQuiz } from '@/components/kids/contracts'
export interface PlayPraise { id: string; kind: 'sun' | 'heart' | 'hug'; createdAt: string; openedAt: string | null }
export interface PlayAssessmentReceipt { id: string; kind: 'placement' | 'promotion'; levelId: string; quizRevision: string; score: number; answers: { questionId: string; choiceWord: string }[]; submittedAt: string; /** 셋째 승급 시도부터 참(M7 1) */ assisted?: boolean; /** 둘째 승급 시도에 붙는 도움 응답(맞힌 것만) */ supportAnswers?: { questionId: string; choiceWord: string }[]; supportCompletedAt?: string | null }
export interface PlayLevelAssignment { id: string; levelId: string; source: 'placement' | 'promotion' | 'guardian'; createdAt: string; startOrdinal: number }
export interface PlayExpansionState { available: boolean; favorites: string[]; praise: PlayPraise[]; assessments: PlayAssessmentReceipt[]; adjustments: PlayLevelAssignment[] }
export interface PlayAssessment { id: string; kind: 'placement' | 'promotion'; levelId: string; quiz: KidsUnitQuiz; /** 두 번 못 넘은 승급 — 다음 시도 전에 도움 화면 한 번(M7 1). attemptId 는 둘째 시도 */ support?: { attemptId: string; index: number } }
export const unavailablePlayExpansion = (): PlayExpansionState => ({ available: false, favorites: [], praise: [], assessments: [], adjustments: [] })

/** 승급을 이만큼 못 넘으면 도움 화면을 한 번 본다(M7 1) — 통과 점수 4 는 도움 뒤에도 같다. */
export const PROMOTION_SUPPORT_AFTER = 2
/**
 * 같은 판 승급 시도 기록(차례대로)에서 지금 도움 화면을 보여야 하는지.
 * 두 번 모두 못 넘었고 둘째 시도의 도움이 끝나지 않았으면 그 시도와 이어 볼 문항 차례를 돌려준다.
 */
export function promotionSupportDue(previous: readonly Pick<PlayAssessmentReceipt, 'id' | 'score' | 'supportAnswers' | 'supportCompletedAt'>[]): { attemptId: string; index: number } | null {
  if (previous.length < PROMOTION_SUPPORT_AFTER || previous.some(row => row.score >= 4)) return null
  const second = previous[PROMOTION_SUPPORT_AFTER - 1]
  if (second.supportCompletedAt) return null
  return { attemptId: second.id, index: second.supportAnswers?.length ?? 0 }
}
