// apps/web/src/lib/learner/reading-goals/types.ts
//
// R0 읽기 목표 — A/B 공유 형식 경계(Lead 합의본 2026-11-02, 아래 본문은 합의본 그대로). 소유 T-0379(A), T-0380(B)은 읽기만.
// B 의 검증된 SQL 응답 계약이 필드 변경을 요구하면 B 가 Lead 에 이음을 보고하고 A 가 바꾼다.
// 자유 텍스트 · 점수 · 프로필 사본 · 개인정보 없음.
// Root 결정(2026-11-02) 반영: 포트의 모든 호출은 expectedOwnerId 를 **별도 비교 인자**로 받는다(SQL 주체 · 요청 DTO 필드 아님 —
// 서버 어댑터가 새 getUser() 와 비교해 다르면 RPC 0 으로 닫힌다). 성공 응답은 서버가 확인한 ownerId 를 싣고(SQL 은 auth.uid() 그대로,
// 어댑터가 덧붙인다), 클라이언트는 다른 ownerId 를 표시 · 상태 갱신 · 다음 요청 전에 거부한다. 요청 본문 필드는 그대로.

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
  | { status: 'appended' | 'replayed'; ownerId: string; revision: ReadingGoalRevision }
  | { status: 'conflict'; ownerId: string; current: ReadingGoalRevision }      // newer own revision or changed body for same key
  | { status: 'unconfirmed' }                                 // transport/uncertain: read by key before explicit retry
  | { status: 'invalid' }
  | { status: 'signed_out' }

export type ReadingGoalKeyStatus =
  | { status: 'found'; ownerId: string; revision: ReadingGoalRevision }
  | { status: 'absent'; ownerId: string }
  | { status: 'unavailable' }
  | { status: 'signed_out' }

export interface ReadingGoalPort {        // owner is always server-derived; expectedOwnerId is a comparison guard only, never a query subject
  load(expectedOwnerId: string): Promise<ReadingGoalLoad>
  append(expectedOwnerId: string, req: ReadingGoalAppendRequest): Promise<ReadingGoalAppendResult>
  statusByRequestKey(expectedOwnerId: string, requestKey: string): Promise<ReadingGoalKeyStatus>
}
