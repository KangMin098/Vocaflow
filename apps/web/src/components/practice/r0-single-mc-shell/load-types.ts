// apps/web/src/components/practice/r0-single-mc-shell/load-types.ts
//
// R0 단일 객관식 개발 셸이 받는 서버 경계 형식 — **T-0375 runtime(r0-single-mc-runtime.ts)의 공개 형식과 같은 이름 · 모양**.
// runtime 이 이 브랜치에 들어오면 이 파일은 `export type { … } from '@/lib/learner/r0-single-mc-runtime'` 한 줄로 바뀐다.
// 값 · 구현 없음. 키 · 원 행 · mutation id · 인증 원자료는 형식에 없다. stored 는 지문 · 선택지를 싣지 않는다(C1).

import type { R0McEnvelope, R0McPublicDescriptor } from '@/lib/learner/r0-single-mc-material'
import type { R0McReceipt } from '@/lib/learner/r0-single-mc-server'

export interface R0McStoredBinding {
  materialId: string
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
  qualificationRevision: string
  contentHash: string
}

export interface R0McStoredEnvelope {
  status: 'stored'
  receipt: R0McReceipt
  contentHash: string
}

export type R0McLoadResult =
  | { state: 'off' }
  | { state: 'invalid' }
  | { state: 'signed_out' }
  | { state: 'unavailable'; ownerId: string | null; attemptId: string | null; materialId: string | null }
  | { state: 'hold'; ownerId: string; attemptId: string | null; materialId: string }
  | { state: 'unknown'; ownerId: string; attemptId: string | null; materialId: string }
  | { state: 'mismatched'; ownerId: string; attemptId: string; materialId: string }
  | { state: 'ready'; ownerId: string; attemptId: string | null; materialId: string; descriptor: R0McPublicDescriptor }
  | { state: 'stored'; ownerId: string; attemptId: string; materialId: string; envelope: R0McStoredEnvelope; binding: R0McStoredBinding }

export type R0McActionResult = R0McEnvelope | { status: 'off' }

/** 서버 action 두 개(readR0McStatus · submitR0Mc)와 같은 시그니처 — expectedOwnerId 는 비교 가드일 뿐 */
export interface R0ShellActions {
  submit: (expectedOwnerId: string, dto: unknown) => Promise<R0McActionResult>
  readStatus: (expectedOwnerId: string, dto: unknown) => Promise<R0McActionResult>
}
