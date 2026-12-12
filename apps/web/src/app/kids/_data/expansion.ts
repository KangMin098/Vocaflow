// apps/web/src/app/kids/_data/expansion.ts
import type { KidsUnitQuiz } from '@/components/kids/contracts'
export interface PlayPraise { id: string; kind: 'sun' | 'heart' | 'hug'; createdAt: string; openedAt: string | null }
export interface PlayAssessmentReceipt { id: string; kind: 'placement' | 'promotion'; levelId: string; quizRevision: string; score: number; answers: { questionId: string; choiceWord: string }[]; submittedAt: string }
export interface PlayLevelAssignment { id: string; levelId: string; source: 'placement' | 'promotion' | 'guardian'; createdAt: string; startOrdinal: number }
export interface PlayExpansionState { available: boolean; favorites: string[]; praise: PlayPraise[]; assessments: PlayAssessmentReceipt[]; adjustments: PlayLevelAssignment[] }
export interface PlayAssessment { id: string; kind: 'placement' | 'promotion'; levelId: string; quiz: KidsUnitQuiz }
export const unavailablePlayExpansion = (): PlayExpansionState => ({ available: false, favorites: [], praise: [], assessments: [], adjustments: [] })
