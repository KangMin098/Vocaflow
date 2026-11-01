// apps/web/src/lib/textfit/trial-link-store.ts
//
// 체험 연결 저장소 — `fit_trial_*` 좁은 SECURITY DEFINER RPC 6개만 부르는 어댑터(T-0359).
//   SQL 제안: output/claude-team/r0-trial-account-bridge/proposed.apply.sql(미적용).
//
// 서비스 클라이언트는 **목적 한정**이다: analytics 이벤트 라우트와 같은 방식으로 만들되
//   (createServiceClient(url, key, { auth: { persistSession: false } })) 밖으로는 `rpc` 6개만 내보낸다.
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
  claim(a: {
    pendingHash: string
    userId: string
    consentVersion: string
    consentScope: string
  }): Promise<StoreOutcome<StoreClaimRow>>
  decline(a: { pendingHash: string; userId: string }): Promise<StoreOutcome<object>>
  abandon(a: { headHash: string }): Promise<StoreOutcome<object>>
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
  'fit_trial_claim',
  'fit_trial_decline',
  'fit_trial_abandon',
  'fit_trial_result',
] as const
type TrialRpcName = (typeof TRIAL_LINK_RPCS)[number]

/** RPC 하나를 부르고 jsonb 결과를 검사한다 — 오류 · 비객체 · ok 누락은 모두 Unavailable */
async function call<T>(rpc: TrialRpc, fn: TrialRpcName, args: Record<string, unknown>): Promise<StoreOutcome<T>> {
  let res: { data: unknown; error: unknown }
  try {
    res = await rpc(fn, args)
  } catch {
    throw new TrialStoreUnavailable(fn)
  }
  const d = res.data as { ok?: unknown; code?: unknown } | null
  if (res.error || !d || typeof d !== 'object' || typeof d.ok !== 'boolean') throw new TrialStoreUnavailable(fn)
  if (d.ok === false && typeof d.code !== 'string') throw new TrialStoreUnavailable(fn)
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
      }),
    prepare: (a) =>
      call(rpc, 'fit_trial_prepare', { p_head_hash: a.headHash, p_user: a.userId, p_pending_hash: a.pendingHash }),
    claim: (a) =>
      call(rpc, 'fit_trial_claim', {
        p_pending_hash: a.pendingHash,
        p_user: a.userId,
        p_consent_version: a.consentVersion,
        p_consent_scope: a.consentScope,
      }),
    decline: (a) => call(rpc, 'fit_trial_decline', { p_pending_hash: a.pendingHash, p_user: a.userId }),
    abandon: (a) => call(rpc, 'fit_trial_abandon', { p_head_hash: a.headHash }),
    result: (a) => call(rpc, 'fit_trial_result', { p_user: a.userId }),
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
  return createRpcTrialLinkStore(async (fn, args) => {
    const { data, error } = await client.rpc(fn as never, args as never)
    return { data, error }
  })
}
