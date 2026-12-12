// apps/web/src/lib/course/support-model.ts
import type { DcpItem } from '@/lib/learner/dcp'

export type SupportStage = 'vocabulary' | 'structure' | 'practice-vocabulary' | 'practice-structure' | 'transfer'
export type SupportCause = 'vocabulary' | 'structure'
export type SupportAnswer = { choice: number } | { order: number[] } | { position: number }
export interface SupportExercise { sentence: string; prompt: string; choices: string[]; focus: string }
export interface GrammarMini { title: string; parts: { text: string; label: string; explanation: string }[] }
export interface SupportReceipt { stage: SupportStage; answer: SupportAnswer; correct: boolean; recordId: string }
export interface SupportReady {
  state: 'ready'
  courseId: string
  unitId: string
  parentRecordId: string
  contentHash: string
  sentence: string
  stage: SupportStage | 'complete'
  causes: SupportCause[]
  receipts: SupportReceipt[]
  exercise: SupportExercise | null
  mini: GrammarMini | null
  transferItem: DcpItem | null
}
export type UnitSupportState = { state: 'waiting' } | { state: 'correct' } | SupportReady
export type SupportLoadResult = { ok: true; support: UnitSupportState } | { ok: false; error: string }
export type SupportSubmitResult = { ok: true; support: SupportReady; feedback: { correct: boolean; explanation: string; recordId: string; answerKey: Record<string, unknown> | null } }
  | { ok: false; error: string; outcomeUnknown?: true }

/** These are assisted observations; no stage, memory state or mastery is stored. */
export function supportCauses(receipts: readonly SupportReceipt[]): SupportCause[] {
  return (['vocabulary', 'structure'] as const).filter(stage => receipts.some(r => r.stage === stage && !r.correct))
}

export function supportStages(receipts: readonly SupportReceipt[]): SupportStage[] {
  const causes = supportCauses(receipts)
  return ['vocabulary', 'structure', ...causes.map(c => `practice-${c}` as SupportStage), 'transfer']
}

export function nextSupportStage(receipts: readonly SupportReceipt[]): SupportStage | 'complete' {
  return supportStages(receipts).find(stage => !receipts.some(r => r.stage === stage)) ?? 'complete'
}
