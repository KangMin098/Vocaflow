// apps/web/src/lib/learner/reading-goals/validation.ts
//
// 포트가 돌려준 값(신뢰하지 않음)의 모양 검증. 맞지 않으면 「불러오지 못함 · 알 수 없음」으로 다루고,
// 실패를 빈 목록으로 접지 않는다.

import type {
  ReadingGoalAppendRequest,
  ReadingGoalAppendResult,
  ReadingGoalKeyStatus,
  ReadingGoalLoad,
  ReadingGoalRevision,
} from './types'

const UUID_LOWER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const ACTIONS = new Set(['create', 'pause', 'resume'])

export function isLowerUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_LOWER.test(v)
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 개정 행 하나 — 행위와 생애가 맞물려야 한다(create/resume → active, pause → paused) */
export function isRevision(v: unknown): v is ReadingGoalRevision {
  if (!isObj(v)) return false
  const okNums =
    Number.isInteger(v.revision) &&
    (v.revision as number) >= 1 &&
    Number.isInteger(v.templateVersion) &&
    (v.templateVersion as number) >= 1 &&
    (v.previousRevision === null || (Number.isInteger(v.previousRevision) && (v.previousRevision as number) === (v.revision as number) - 1))
  if (!okNums) return false
  if (!isLowerUuid(v.goalId) || !isLowerUuid(v.requestKey)) return false
  if (v.templateId !== 'C-RD1' || typeof v.action !== 'string' || !ACTIONS.has(v.action)) return false
  if (v.action === 'create' ? v.revision !== 1 || v.previousRevision !== null : v.previousRevision === null) return false
  const lifecycle = v.action === 'pause' ? 'paused' : 'active'
  if (v.lifecycle !== lifecycle) return false
  return typeof v.recordedAt === 'string' && !Number.isNaN(Date.parse(v.recordedAt))
}

/** load 결과 — 모양이 틀리면 null(호출 쪽이 unavailable 로 다룬다), 다른 주인이면 'owner_mismatch' */
export function parseLoad(v: unknown, expectedOwnerId: string): ReadingGoalLoad | null | 'owner_mismatch' {
  if (!isObj(v)) return null
  if (v.state === 'signed_out' || v.state === 'unavailable') return { state: v.state }
  if (v.state !== 'own' || !isLowerUuid(v.ownerId) || !Array.isArray(v.goals) || !Array.isArray(v.history)) return null
  if (v.ownerId !== expectedOwnerId) return 'owner_mismatch'
  if (!v.goals.every(isRevision) || !v.history.every(isRevision)) return null
  return { state: 'own', ownerId: v.ownerId, goals: v.goals.map((r) => ({ ...r })), history: v.history.map((r) => ({ ...r })) }
}

/** 돌아온 개정이 이 요청의 결과인가 — 키 · 행위 · 목표 · 이전 개정 · 템플릿이 모두 같아야 한다 */
export function revisionAnswers(rev: ReadingGoalRevision, req: ReadingGoalAppendRequest): boolean {
  return (
    rev.requestKey === req.requestKey &&
    rev.action === req.action &&
    rev.templateId === req.templateId &&
    rev.templateVersion === req.templateVersion &&
    (req.goalId === null ? rev.revision === 1 : rev.goalId === req.goalId) &&
    rev.previousRevision === req.expectedPreviousRevision
  )
}

export type CheckedAppend =
  | { kind: 'saved'; revision: ReadingGoalRevision }
  | { kind: 'conflict'; current: ReadingGoalRevision }
  | { kind: 'unconfirmed' }
  | { kind: 'invalid' }
  | { kind: 'signed_out' }
  /** 서버가 확인한 주인이 기대한 주인과 다르다 — 표시 · 상태 갱신 · 다음 요청 전에 거부 */
  | { kind: 'owner_mismatch' }

/** 성공류 응답은 ownerId 가 기대한 주인과 같아야 한다(없으면 거부) */
function ownerOk(r: Record<string, unknown>, expectedOwnerId: string): boolean {
  return r.ownerId === expectedOwnerId
}

/** append 결과 판정 — 모양이 틀리거나 다른 요청의 개정이면 「확인 안 됨」(같은 키로 상태 읽기) */
export function checkAppend(raw: unknown, req: ReadingGoalAppendRequest, expectedOwnerId: string): CheckedAppend {
  if (!isObj(raw)) return { kind: 'unconfirmed' }
  const r = raw as Partial<ReadingGoalAppendResult> & Record<string, unknown>
  if ((r.status === 'appended' || r.status === 'replayed' || r.status === 'conflict') && !ownerOk(r, expectedOwnerId)) return { kind: 'owner_mismatch' }
  if (r.status === 'appended' || r.status === 'replayed') {
    return isRevision(r.revision) && revisionAnswers(r.revision, req) ? { kind: 'saved', revision: { ...r.revision } } : { kind: 'unconfirmed' }
  }
  if (r.status === 'conflict') {
    const cur = r.current
    return isRevision(cur) && (req.goalId === null ? cur.templateId === req.templateId : cur.goalId === req.goalId) ? { kind: 'conflict', current: { ...cur } } : { kind: 'unconfirmed' }
  }
  if (r.status === 'invalid') return { kind: 'invalid' }
  if (r.status === 'signed_out') return { kind: 'signed_out' }
  return { kind: 'unconfirmed' }
}

export type CheckedKeyStatus =
  | { kind: 'saved'; revision: ReadingGoalRevision }
  | { kind: 'absent' }
  | { kind: 'unavailable' }
  | { kind: 'signed_out' }
  /** 같은 키에 다른 본문이 기록돼 있다 — 이 요청은 저장되지 않았다 */
  | { kind: 'conflict'; current: ReadingGoalRevision }
  | { kind: 'owner_mismatch' }

export function checkKeyStatus(raw: unknown, req: ReadingGoalAppendRequest, expectedOwnerId: string): CheckedKeyStatus {
  if (!isObj(raw)) return { kind: 'unavailable' }
  const r = raw as Partial<ReadingGoalKeyStatus> & Record<string, unknown>
  if ((r.status === 'found' || r.status === 'absent') && !ownerOk(r, expectedOwnerId)) return { kind: 'owner_mismatch' }
  if (r.status === 'found') {
    if (!isRevision(r.revision) || r.revision.requestKey !== req.requestKey) return { kind: 'unavailable' }
    return revisionAnswers(r.revision, req) ? { kind: 'saved', revision: { ...r.revision } } : { kind: 'conflict', current: { ...r.revision } }
  }
  if (r.status === 'absent') return { kind: 'absent' }
  if (r.status === 'signed_out') return { kind: 'signed_out' }
  return { kind: 'unavailable' }
}
