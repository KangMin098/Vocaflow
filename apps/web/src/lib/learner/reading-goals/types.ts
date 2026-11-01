// apps/web/src/lib/learner/reading-goals/types.ts
//
// R0 읽기 목표 — A/B 공유 형식 경계(Lead 합의본 2026-11-02, 아래 본문은 합의본 그대로). 소유 T-0379(A), T-0380(B)은 읽기만.
// B 의 검증된 SQL 응답 계약이 필드 변경을 요구하면 B 가 Lead 에 이음을 보고하고 A 가 바꾼다.
// 자유 텍스트 · 점수 · 프로필 사본 · 개인정보 없음.

export type ReadingGoalTemplateId = 'C-RD1'          // one reviewed aspiration; version is separate
export type ReadingGoalAction = 'create' | 'pause' | 'resume'
export type ReadingGoalLifecycle = 'active' | 'paused'

export interface ReadingGoalRevision {   // one immutable ledger row, as the server returns it
  goalId: string            // lowercase uuid, server-assigned on create
  revision: number          // 1..n per goal, server-assigned
  previousRevision: number | null
  templateId: ReadingGoalTemplateId
  templateVersion: number
  action: ReadingGoalAction
  lifecycle: ReadingGoalLifecycle   // state after this action
  recordedAt: string        // server time, ISO
  requestKey: string        // client lowercase uuid, unique per owner
}

export type ReadingGoalLoad =
  | { state: 'own'; ownerId: string; goals: ReadingGoalRevision[] /* latest per goal */; history: ReadingGoalRevision[] }
  | { state: 'signed_out' }
  | { state: 'unavailable' }                 // never collapsed to empty

export interface ReadingGoalAppendRequest {
  requestKey: string
  action: ReadingGoalAction
  goalId: string | null                       // null only for create
  expectedPreviousRevision: number | null     // null only for create
  templateId: ReadingGoalTemplateId
  templateVersion: number
}

export type ReadingGoalAppendResult =
  | { status: 'appended' | 'replayed'; revision: ReadingGoalRevision }
  | { status: 'conflict'; current: ReadingGoalRevision }      // newer own revision or changed body for same key
  | { status: 'unconfirmed' }                                 // transport/uncertain: read by key before explicit retry
  | { status: 'invalid' }
  | { status: 'signed_out' }

export type ReadingGoalKeyStatus =
  | { status: 'found'; revision: ReadingGoalRevision }
  | { status: 'absent' }
  | { status: 'unavailable' }
  | { status: 'signed_out' }

export interface ReadingGoalPort {        // owner is always server-derived; no userId argument
  load(): Promise<ReadingGoalLoad>
  append(req: ReadingGoalAppendRequest): Promise<ReadingGoalAppendResult>
  statusByRequestKey(requestKey: string): Promise<ReadingGoalKeyStatus>
}
