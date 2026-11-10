// apps/web/src/lib/learner/reading-goal-repository.server.ts
//
// R0 읽기 목표 — 서버 저장소(T-0381, R0-READING-GOAL-OWNED-REPOSITORY-20261102 v1). ReadingGoalPort(T-0379 types) 구현.
//
// 호출마다(load · append · statusByRequestKey):
//   ① 입력 검증 — 틀리면 클라이언트 생성 · getUser · RPC 0 으로 닫힌 결과(append invalid · 읽기 unavailable)
//   ② 요청 쿠키에 묶인 일반 서버 클라이언트를 **새로** 만든다(lib/supabase/server createClient — service role 아님, 전역 재사용 없음)
//   ③ 그 클라이언트로 auth.getUser() — 세션 없음 → signed_out, 다른 Auth 오류 · 예외 → 읽기 unavailable · append unconfirmed.
//      expectedOwnerId 는 비교에만 쓴다. 실제 사용자와 다르면 RPC 0 으로 signed_out(기대한 주인으로는 로그인돼 있지 않다).
//   ④ **같은** 클라이언트로 승인 SQL(11ac5171…) RPC 를 정확히 한 번 — 자동 재시도 · 새 키 없음. SQL 사용자는 auth.uid() 뿐이다.
//   ⑤ 응답을 엄격히 해석(정확한 키 집합 · 값 범위 · 요청과의 대응). 모르는 모양 · 전송 실패 → append unconfirmed · 읽기 unavailable.
//   ⑥ 성공(appended · replayed · conflict · found · absent · own)에만 ③에서 확인한 사용자 id 를 ownerId 로 붙인다(인자를 되돌려 쓰지 않는다).
// conflict 는 「지금 내 최신 개정」일 뿐 이 요청의 저장 확인이 아니다. 표 · 프로필 · 점수 · 이벤트를 직접 건드리지 않는다.
import 'server-only'

import { createClient } from '@/lib/supabase/server'

import type {
  ReadingGoalAppendRequest,
  ReadingGoalAppendResult,
  ReadingGoalKeyStatus,
  ReadingGoalLoad,
  ReadingGoalPort,
  ReadingGoalRevision,
} from './reading-goals/types'
import { isLowerUuid, isRevision, revisionAnswers } from './reading-goals/validation'

/** 이 저장소가 쓰는 일반 서버 클라이언트의 좁은 모양 */
export interface ReadingGoalClient {
  auth: { getUser(): Promise<{ data: { user: { id: string } | null } | null; error: unknown }> }
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>
}

export interface ReadingGoalRepositoryDeps {
  /** 호출마다 새 요청 쿠키 결속 클라이언트 */
  createClient: () => Promise<ReadingGoalClient>
}

const DEFAULT_DEPS: ReadingGoalRepositoryDeps = {
  createClient: createClient as unknown as () => Promise<ReadingGoalClient>,
}

const ACTIONS = new Set(['create', 'pause', 'resume'])
const REVISION_KEYS = ['action', 'goalId', 'lifecycle', 'previousRevision', 'recordedAt', 'requestKey', 'revision', 'templateId', 'templateVersion']
const ISO_MS_Z = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function exactKeys(o: Record<string, unknown>, keys: readonly string[]): boolean {
  const k = Object.keys(o)
  return k.length === keys.length && keys.every((x) => Object.prototype.hasOwnProperty.call(o, x))
}

/** SQL reading_goal_revision_json 그대로의 모양만 — 키 9개 정확히, 시각은 UTC 밀리초 Z */
function parseRevision(v: unknown): ReadingGoalRevision | null {
  if (!isObj(v) || !exactKeys(v, REVISION_KEYS) || !isRevision(v)) return null
  if (typeof v.recordedAt !== 'string' || !ISO_MS_Z.test(v.recordedAt)) return null
  return {
    goalId: v.goalId,
    revision: v.revision,
    previousRevision: v.previousRevision,
    templateId: v.templateId,
    templateVersion: v.templateVersion,
    action: v.action,
    lifecycle: v.lifecycle,
    recordedAt: v.recordedAt,
    requestKey: v.requestKey,
  }
}

function validAppendRequest(r: unknown): r is ReadingGoalAppendRequest {
  if (!isObj(r) || !exactKeys(r, ['requestKey', 'action', 'goalId', 'expectedPreviousRevision', 'templateId', 'templateVersion'])) return false
  if (!isLowerUuid(r.requestKey) || typeof r.action !== 'string' || !ACTIONS.has(r.action)) return false
  if (r.templateId !== 'C-RD1' || !Number.isInteger(r.templateVersion) || (r.templateVersion as number) < 1) return false
  if (r.action === 'create') return r.goalId === null && r.expectedPreviousRevision === null
  return isLowerUuid(r.goalId) && Number.isInteger(r.expectedPreviousRevision) && (r.expectedPreviousRevision as number) >= 1
}

type Verified = { kind: 'ok'; client: ReadingGoalClient; userId: string } | { kind: 'signed_out' } | { kind: 'error' }

function isSessionMissing(error: unknown): boolean {
  // supabase-js: 세션 쿠키가 없으면 { user: null, error: AuthSessionMissingError } — 로그인 안 됨이지 장애가 아니다
  return isObj(error) && error.name === 'AuthSessionMissingError'
}

/** 새 클라이언트 + 그 클라이언트의 getUser. 기대 주인과 다르면 signed_out(이후 RPC 없음) */
async function verify(deps: ReadingGoalRepositoryDeps, expectedOwnerId: string): Promise<Verified> {
  let client: ReadingGoalClient
  try {
    client = await deps.createClient()
  } catch {
    return { kind: 'error' }
  }
  let res: Awaited<ReturnType<ReadingGoalClient['auth']['getUser']>>
  try {
    res = await client.auth.getUser()
  } catch {
    return { kind: 'error' }
  }
  if (!isObj(res)) return { kind: 'error' }
  const user = isObj(res.data) ? res.data.user : null
  if (res.error) return isSessionMissing(res.error) && !user ? { kind: 'signed_out' } : { kind: 'error' }
  if (!user) return { kind: 'signed_out' }
  if (!isLowerUuid(user.id)) return { kind: 'error' }
  if (user.id !== expectedOwnerId) return { kind: 'signed_out' }
  return { kind: 'ok', client, userId: user.id }
}

/**
 * RPC 한 번 — 오류 · 예외는 null(전송 불확실).
 * 호출부가 `client.rpc('<리터럴>', …)` 를 직접 적고 여기엔 실행 함수만 넘긴다 — 이름을 변수로 넘기면
 * 권한 감사(rpc-call-sites.test.ts)가 그 RPC 를 「미사용」으로 오분류한다.
 */
async function rpcOnce(run: () => PromiseLike<unknown>): Promise<{ data: unknown } | null> {
  try {
    const r = await run()
    if (!isObj(r) || r.error) return null
    return { data: r.data }
  } catch {
    return null
  }
}

function parseAppend(data: unknown, req: ReadingGoalAppendRequest, ownerId: string): ReadingGoalAppendResult {
  if (!isObj(data)) return { status: 'unconfirmed' }
  switch (data.status) {
    case 'appended':
    case 'replayed': {
      if (!exactKeys(data, ['status', 'revision'])) return { status: 'unconfirmed' }
      const revision = parseRevision(data.revision)
      // 이 요청의 결과인지 — 키 · 행위 · 템플릿 · 목표 · 이전 개정이 모두 맞아야 저장 확인이다
      if (!revision || !revisionAnswers(revision, req)) return { status: 'unconfirmed' }
      return { status: data.status, ownerId, revision }
    }
    case 'conflict': {
      if (!exactKeys(data, ['status', 'current'])) return { status: 'unconfirmed' }
      const current = parseRevision(data.current)
      return current ? { status: 'conflict', ownerId, current } : { status: 'unconfirmed' }
    }
    case 'invalid':
      return exactKeys(data, ['status']) ? { status: 'invalid' } : { status: 'unconfirmed' }
    case 'signed_out':
      return exactKeys(data, ['status']) ? { status: 'signed_out' } : { status: 'unconfirmed' }
    default:
      return { status: 'unconfirmed' }
  }
}

function parseKeyStatus(data: unknown, requestKey: string, ownerId: string): ReadingGoalKeyStatus {
  if (!isObj(data)) return { status: 'unavailable' }
  if (data.status === 'found' && exactKeys(data, ['status', 'revision'])) {
    const revision = parseRevision(data.revision)
    return revision && revision.requestKey === requestKey ? { status: 'found', ownerId, revision } : { status: 'unavailable' }
  }
  if (data.status === 'absent' && exactKeys(data, ['status'])) return { status: 'absent', ownerId }
  if (data.status === 'signed_out' && exactKeys(data, ['status'])) return { status: 'signed_out' }
  return { status: 'unavailable' }
}

function parseLoad(data: unknown, ownerId: string): ReadingGoalLoad {
  if (!isObj(data)) return { state: 'unavailable' }
  if (data.state === 'signed_out' && exactKeys(data, ['state'])) return { state: 'signed_out' }
  if (data.state !== 'own' || !exactKeys(data, ['state', 'ownerId', 'goals', 'history'])) return { state: 'unavailable' }
  // SQL 이 실제로 본 주체(auth.uid())가 이 호출에서 확인한 사용자와 같아야 한다
  if (data.ownerId !== ownerId || !Array.isArray(data.goals) || !Array.isArray(data.history)) return { state: 'unavailable' }
  const history: ReadingGoalRevision[] = []
  for (const h of data.history) {
    const r = parseRevision(h)
    if (!r) return { state: 'unavailable' }
    history.push(r)
  }
  const goals: ReadingGoalRevision[] = []
  for (const g of data.goals) {
    const r = parseRevision(g)
    if (!r) return { state: 'unavailable' }
    goals.push(r)
  }
  // goals = 목표별 최신 — 이력에서 목표마다 가장 큰 개정과 정확히 같아야 하고, 이력의 목표는 모두 goals 에 있어야 한다
  const latest = new Map<string, ReadingGoalRevision>()
  for (const h of history) {
    const cur = latest.get(h.goalId)
    if (!cur || h.revision > cur.revision) latest.set(h.goalId, h)
  }
  if (goals.length !== latest.size || new Set(goals.map((g) => g.goalId)).size !== goals.length) return { state: 'unavailable' }
  for (const g of goals) {
    const l = latest.get(g.goalId)
    if (!l || JSON.stringify(l) !== JSON.stringify(g)) return { state: 'unavailable' }
  }
  return { state: 'own', ownerId, goals, history }
}

export function createReadingGoalRepository(deps: ReadingGoalRepositoryDeps = DEFAULT_DEPS): ReadingGoalPort {
  return {
    async load(expectedOwnerId) {
      if (!isLowerUuid(expectedOwnerId)) return { state: 'unavailable' }
      const v = await verify(deps, expectedOwnerId)
      if (v.kind === 'signed_out') return { state: 'signed_out' }
      if (v.kind === 'error') return { state: 'unavailable' }
      const r = await rpcOnce(() => v.client.rpc('reading_goal_load'))
      return r ? parseLoad(r.data, v.userId) : { state: 'unavailable' }
    },

    async append(expectedOwnerId, req) {
      if (!isLowerUuid(expectedOwnerId) || !validAppendRequest(req)) return { status: 'invalid' }
      const v = await verify(deps, expectedOwnerId)
      if (v.kind === 'signed_out') return { status: 'signed_out' }
      if (v.kind === 'error') return { status: 'unconfirmed' }
      const r = await rpcOnce(() => v.client.rpc('reading_goal_append', {
        p_request_key: req.requestKey,
        p_action: req.action,
        p_goal_id: req.goalId,
        p_expected_previous_revision: req.expectedPreviousRevision,
        p_template_id: req.templateId,
        p_template_version: req.templateVersion,
      }))
      return r ? parseAppend(r.data, req, v.userId) : { status: 'unconfirmed' }
    },

    async statusByRequestKey(expectedOwnerId, requestKey) {
      if (!isLowerUuid(expectedOwnerId) || !isLowerUuid(requestKey)) return { status: 'unavailable' }
      const v = await verify(deps, expectedOwnerId)
      if (v.kind === 'signed_out') return { status: 'signed_out' }
      if (v.kind === 'error') return { status: 'unavailable' }
      const r = await rpcOnce(() => v.client.rpc('reading_goal_status_by_request_key', { p_request_key: requestKey }))
      return r ? parseKeyStatus(r.data, requestKey, v.userId) : { status: 'unavailable' }
    },
  }
}
