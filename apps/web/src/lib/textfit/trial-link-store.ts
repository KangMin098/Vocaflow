// apps/web/src/lib/textfit/trial-link-store.ts
//
// 체험 연결 저장소 — `fit_trial_*` 좁은 SECURITY DEFINER RPC 8개만 부르는 어댑터(T-0359).
//   SQL 제안: output/claude-team/r0-trial-account-bridge/proposed.apply.sql(미적용).
//
// 서비스 클라이언트는 **목적 한정**이다: analytics 이벤트 라우트와 같은 방식으로 만들되
//   (createServiceClient(url, key, { auth: { persistSession: false } })) 밖으로는 `rpc` 8개만 내보낸다.
//   `createAdminClient` 는 쓰지 않는다 — 그 계약은 requireAdmin 을 전제한다.
//   이 팩토리는 서버 관문 · 출처 · 쿠키 검사(필요하면 getUser) 뒤에만 불린다(trial-link-server 가 보장).
//
// 실패는 닫힌 쪽으로: RPC 오류 · 모르는 모양은 TrialStoreUnavailable 로 던진다 — 성공으로 번역하지 않는다.
import 'server-only'

import { createClient as createServiceClient } from '@supabase/supabase-js'

import type { TrialLinkErrorCode } from './trial-link-contract'

export type StoreOk<T> = { ok: true } & T
export type StoreRejected = { ok: false; code: TrialLinkErrorCode }
export type StoreOutcome<T> = StoreOk<T> | StoreRejected

export interface StoreRecordRow {
  record_id: string
  recorded_at: string
  correct: boolean
  response_count: number
}

export interface StoreSummaryRow {
  record_count: number
  response_count: number
  first_at: string | null
  last_at: string | null
  latest_correct: boolean | null
  pending_expires_at: string
}

export interface StoreClaimRow {
  replayed: boolean
  link_id: string
  linked_at: string
  record_id: string | null
}

export interface StoreWithdrawRow {
  replayed: boolean
  link_id: string
  withdrawn_at: string
}

export interface StoreLinkedRow {
  record_id: string
  link_id: string
  item_id: string
  choice: number
  correct: boolean
  response_count: number
  first_at: string
  last_at: string
  linked_at: string
  assistance: string
  consent_version: string
}

/** 저장소 경계 — 인자는 해시 · uuid · 닫힌 값만(원문 토큰 없음) */
export interface TrialLinkStore {
  record(a: {
    headHash: string | null
    newHeadHash: string
    choice: number
    correct: boolean
    goalSelected: boolean | null
  }): Promise<StoreOutcome<StoreRecordRow>>
  prepare(a: { headHash: string; userId: string; pendingHash: string }): Promise<StoreOutcome<StoreSummaryRow>>
  /** 재진입: 같은 소유자의 열린 대기 핸들 요약(원래 만료) — 회전 · 청구 없음 */
  pendingSummary(a: { pendingHash: string; userId: string }): Promise<StoreOutcome<StoreSummaryRow>>
  claim(a: {
    pendingHash: string
    userId: string
    consentVersion: string
    consentScope: string
  }): Promise<StoreOutcome<StoreClaimRow>>
  decline(a: { pendingHash: string; userId: string }): Promise<StoreOutcome<object>>
  abandon(a: { headHash: string }): Promise<StoreOutcome<object>>
  withdraw(a: { linkId: string; userId: string }): Promise<StoreOutcome<StoreWithdrawRow>>
  result(a: { userId: string }): Promise<StoreOutcome<{ records: StoreLinkedRow[] }>>
}

export class TrialStoreUnavailable extends Error {
  constructor(public readonly fn: string) {
    super(`trial store unavailable: ${fn}`)
  }
}

export type TrialRpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>

export const TRIAL_LINK_RPCS = [
  'fit_trial_record',
  'fit_trial_prepare',
  'fit_trial_pending_summary',
  'fit_trial_claim',
  'fit_trial_decline',
  'fit_trial_abandon',
  'fit_trial_withdraw',
  'fit_trial_result',
] as const
type TrialRpcName = (typeof TRIAL_LINK_RPCS)[number]

// ── 성공 모양 검사 — 연산마다 필수 필드. 맞지 않으면 성공으로 보지 않는다(P01) ──────
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isTime = (v: unknown): boolean => isStr(v) && !Number.isNaN(Date.parse(v))
const isCount = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v >= 0
const isTimeOrNull = (v: unknown): boolean => v === null || isTime(v)

type Guard = (d: Record<string, unknown>) => boolean

export const isRecordRow: Guard = (d) =>
  isStr(d.record_id) && isTime(d.recorded_at) && typeof d.correct === 'boolean' && isCount(d.response_count) && (d.response_count as number) >= 1

export const isSummaryRow: Guard = (d) =>
  (d.record_count === 0 || d.record_count === 1) &&
  isCount(d.response_count) &&
  isTimeOrNull(d.first_at) &&
  isTimeOrNull(d.last_at) &&
  (d.latest_correct === null || typeof d.latest_correct === 'boolean') &&
  isTime(d.pending_expires_at) &&
  // 기록이 있으면 시각 · 정오 · 응답 수가 모두 있어야 한다
  (d.record_count === 0 || (isTime(d.first_at) && isTime(d.last_at) && typeof d.latest_correct === 'boolean' && (d.response_count as number) >= 1))

export const isClaimRow: Guard = (d) =>
  typeof d.replayed === 'boolean' && isStr(d.link_id) && isTime(d.linked_at) && (d.record_id === null || isStr(d.record_id))

export const isWithdrawRow: Guard = (d) =>
  typeof d.replayed === 'boolean' && isStr(d.link_id) && isTime(d.withdrawn_at)

const isLinkedRow = (r: unknown): boolean => {
  if (typeof r !== 'object' || r === null) return false
  const x = r as Record<string, unknown>
  return (
    isStr(x.record_id) &&
    isStr(x.link_id) &&
    x.item_id === 'fit-trial-hero-topic' &&
    typeof x.choice === 'number' && Number.isInteger(x.choice) && x.choice >= 1 && x.choice <= 5 &&
    typeof x.correct === 'boolean' &&
    isCount(x.response_count) && (x.response_count as number) >= 1 &&
    isTime(x.first_at) && isTime(x.last_at) && isTime(x.linked_at) &&
    x.assistance === 'guided' &&
    isStr(x.consent_version)
  )
}
/** 자기 결과 읽기만 빈 배열을 허용한다 */
export const isResultRows: Guard = (d) => Array.isArray(d.records) && d.records.every(isLinkedRow)

const isEmptyOk: Guard = () => true

/** RPC 하나를 부르고 jsonb 결과를 검사한다 — 오류 · 비객체 · ok 누락 · 성공 모양 불일치는 모두 Unavailable */
async function call<T>(rpc: TrialRpc, fn: TrialRpcName, args: Record<string, unknown>, guard: Guard): Promise<StoreOutcome<T>> {
  let res: { data: unknown; error: unknown }
  try {
    res = await rpc(fn, args)
  } catch {
    throw new TrialStoreUnavailable(fn)
  }
  const d = res.data as Record<string, unknown> | null
  if (res.error || !d || typeof d !== 'object' || Array.isArray(d) || typeof d.ok !== 'boolean') throw new TrialStoreUnavailable(fn)
  if (d.ok === false) {
    if (typeof d.code !== 'string') throw new TrialStoreUnavailable(fn)
    return d as StoreRejected
  }
  if (!guard(d)) throw new TrialStoreUnavailable(fn)
  return d as StoreOutcome<T>
}

/** 주입 가능한 RPC 로 저장소를 만든다 — 테스트는 PGlite · 실제는 서비스 클라이언트 */
export function createRpcTrialLinkStore(rpc: TrialRpc): TrialLinkStore {
  return {
    record: (a) =>
      call(rpc, 'fit_trial_record', {
        p_head_hash: a.headHash,
        p_new_head_hash: a.newHeadHash,
        p_choice: a.choice,
        p_correct: a.correct,
        p_goal_selected: a.goalSelected,
      }, isRecordRow),
    prepare: (a) =>
      call(rpc, 'fit_trial_prepare', { p_head_hash: a.headHash, p_user: a.userId, p_pending_hash: a.pendingHash }, isSummaryRow),
    pendingSummary: (a) =>
      call(rpc, 'fit_trial_pending_summary', { p_pending_hash: a.pendingHash, p_user: a.userId }, isSummaryRow),
    claim: (a) =>
      call(rpc, 'fit_trial_claim', {
        p_pending_hash: a.pendingHash,
        p_user: a.userId,
        p_consent_version: a.consentVersion,
        p_consent_scope: a.consentScope,
      }, isClaimRow),
    decline: (a) => call(rpc, 'fit_trial_decline', { p_pending_hash: a.pendingHash, p_user: a.userId }, isEmptyOk),
    abandon: (a) => call(rpc, 'fit_trial_abandon', { p_head_hash: a.headHash }, isEmptyOk),
    withdraw: (a) => call(rpc, 'fit_trial_withdraw', { p_link: a.linkId, p_user: a.userId }, isWithdrawRow),
    result: (a) => call(rpc, 'fit_trial_result', { p_user: a.userId }, isResultRows),
  }
}

/**
 * 목적 한정 서비스 저장소. env 가 없으면 Unavailable(닫힘). 세션을 저장하지 않는다.
 * ⚠️ 서버 관문이 꺼져 있으면 부르지 말 것 — trial-link-server 가 관문 검사 뒤에만 이 팩토리를 호출한다.
 */
export function createServiceTrialLinkStore(env: Record<string, string | undefined> = process.env): TrialLinkStore {
  const url = env['NEXT_PUBLIC_SUPABASE_URL']
  const key = env['SUPABASE_SERVICE_ROLE_KEY']
  if (!url || !key) throw new TrialStoreUnavailable('config')
  const client = createServiceClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  // `fit_trial_*` 는 생성 Database 타입 밖의 좁은 RPC 라 이름·인자를 느슨하게 받는 뷰로 부른다(동작은 client.rpc 그대로).
  const untyped = client as unknown as { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> }
  return createRpcTrialLinkStore(async (fn, args) => {
    // 전달부 한 줄 — 이름은 위 createRpcTrialLinkStore 의 call(rpc, '<리터럴>', …) 8곳이 정한다(rpc-call-sites.test.ts PASS_THROUGH).
    const { data, error } = await untyped.rpc(fn, args)
    return { data, error }
  })
}
