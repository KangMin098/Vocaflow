// apps/web/src/lib/textfit/trial-link-contract.ts
//
// `/fit` 고정 예시 체험 → 계정 연결 다리의 **동결된 타입 · API 경계**(T-0359).
//   서버(trial-link-server) · UI(TrialLinkConsent · ReadingTrial 어댑터) · 픽스처가 모두 이 파일만 보고 맞춘다.
//   계약 정본: docs/r0/anon-account/CONTRACT.md §2(회전 체인 · 대기 핸들 · 동의 결속 · 첫 소비자 고정).
//
// 클라이언트에서도 import 한다 — 서버 비밀 · 서비스 키 · 쿠키 원문을 여기에 두지 않는다.
//   토큰은 오직 `__Host-` HttpOnly 쿠키로만 오간다. 본문 · URL · localStorage 로 운반하지 않는다.
//
// ⚠️ 두 관문 모두 기본 꺼짐 — 이 TASK 에서는 켜지 않는다(env 편집 · 활성화 없음).
//   NEXT_PUBLIC_FIT_TRIAL_LINK : 화면에 연결 흐름을 보일지(빌드 인라인).
//   FIT_TRIAL_LINK_ENABLED     : 서버가 새 저장 · 연결 연산을 받을지. 꺼져 있으면 특권 클라이언트를 만들기 전에 거부한다.
import { TRIAL_EXCERPT_SHA256, TRIAL_ITEM_ID } from './reading-trial'

// ── 관문 ───────────────────────────────────────────────────────────────
export const TRIAL_LINK_PUBLIC_ENABLED = process.env.NEXT_PUBLIC_FIT_TRIAL_LINK === '1'

/** 서버 관문 — 정확히 '1' 일 때만 켜진다. 없음 · 'true' · 기타 값은 모두 꺼짐 */
export function isTrialLinkServerEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env['FIT_TRIAL_LINK_ENABLED'] === '1'
}

// ── 경로 · 메서드 ──────────────────────────────────────────────────────
export const TRIAL_LINK_API_PATH = '/api/fit/trial'
/** 동의 화면(로그인 · 가입 뒤 next 로 돌아오는 곳) */
export const TRIAL_LINK_PAGE_PATH = '/fit/link'

// S01(봉인 보충): GET /api/fit/trial · GET /fit/link · RSC 렌더 · prefetch · refresh 는 **읽기 전용** —
//   쿠키 설정 · 회전 · prepare · 동의 · 거부 · 청구는 인증 · 출처 · 중복 쿠키 검사를 거친 POST 로만 한다.
//   서버 컴포넌트는 쿠키를 바꾸지 않는다(진입 링크는 prefetch={false} + 명시적 대기 UX).
//   옛 익명 머리 재사용 = 체인 동결 / 이미 소비된 대기 핸들의 같은 소유자 재시도 = 저장된 원래 결과(replayed) — 서로 다른 경로.
//   다른 소유자는 항상 거부. 연결 철회 · 보존 절차는 활성화 선행 조건(이 TASK 범위에서 관문 꺼짐 유지).
/** POST /api/fit/trial 의 연산 — 본문 `{ op, ... }` */
export type TrialLinkOp = 'record' | 'prepare' | 'claim' | 'decline' | 'abandon'
/** GET /api/fit/trial → 로그인 소유자의 연결된 체험 결과(TrialLinkedResultResponse) */
export const TRIAL_LINK_OPS: readonly TrialLinkOp[] = ['record', 'prepare', 'claim', 'decline', 'abandon']

// ── 쿠키(이름만 — 값은 서버만 안다) ────────────────────────────────────
export const TRIAL_HEAD_COOKIE = '__Host-vf-fit-trial'
export const TRIAL_PENDING_COOKIE = '__Host-vf-fit-trial-pending'

// ── 보존 기한(제안 — 자동 삭제 없음, 별도 DB 승인 전 HOLD) ─────────────
export const TRIAL_CHAIN_TTL_DAYS = 30
export const TRIAL_PENDING_TTL_MINUTES = 15

// ── 동의 ───────────────────────────────────────────────────────────────
export const TRIAL_LINK_CONSENT_VERSION = 'fit-trial-link-consent/v1'
export const TRIAL_LINK_SCOPE = 'fit-reading-trial:guided-record:v1'
export const TRIAL_LINK_MODULE = 'fit-reading-trial'

// ── 입력 ───────────────────────────────────────────────────────────────
export type TrialChoice = 1 | 2 | 3 | 4 | 5

/** record 본문 — 닫힌 모양. 정오 · userId · 글 · 토큰은 받지 않는다(알 수 없는 키가 있으면 bad_request) */
export interface TrialRecordInput {
  op: 'record'
  itemId: typeof TRIAL_ITEM_ID
  sourceHash: typeof TRIAL_EXCERPT_SHA256
  choice: TrialChoice
  /** 기존 목표 선택 여부(선택) — 불리언만 */
  goalSelected?: boolean
}

export interface TrialClaimInput {
  op: 'claim'
  consent: { version: typeof TRIAL_LINK_CONSENT_VERSION; scope: typeof TRIAL_LINK_SCOPE; accept: true }
}

export type TrialLinkRequest =
  | TrialRecordInput
  | { op: 'prepare' }
  | TrialClaimInput
  | { op: 'decline' }
  | { op: 'abandon' }

// ── 결과 ───────────────────────────────────────────────────────────────
/** 체험 기록의 출처 — 항상 안내(guided) 연습. 독립 성공 · 숙달 · 진단 점수가 아니다 */
export type TrialAssistance = 'guided'

export interface TrialRecordResult {
  ok: true
  /** 체인당 하나인 고정 기록의 안정 id */
  recordId: string
  /** 이번 응답이 받아들여진 서버 시각(ISO) */
  recordedAt: string
  /** 기록 모양 버전 */
  version: 1
  /** 서버가 TRIAL_KEY 로 계산 — 클라이언트 정오는 믿지 않는다 */
  correct: boolean
  /** 맞히면 해설만, 틀리면 정답 키 + 해설(DcpGradeOk.answerKey 와 같은 모양) */
  answerKey: { explanation_ko: string } | { answer: TrialChoice; explanation_ko: string }
  /** 이 체인에서 받아들인 응답 수(최신 답만 보관) */
  responseCount: number
  assistance: TrialAssistance
}

/** 동의 화면 요약 — 연결될 것을 정확히 */
export interface TrialLinkSummary {
  module: typeof TRIAL_LINK_MODULE
  itemId: typeof TRIAL_ITEM_ID
  /** 연결될 기록 수 — 체인당 0 또는 1 */
  recordCount: 0 | 1
  responseCount: number
  /** 첫 · 마지막 응답 시각(ISO) — 기록이 없으면 null */
  firstAt: string | null
  lastAt: string | null
  /** 최신 답의 정오(서버 계산) — 기록이 없으면 null */
  latestCorrect: boolean | null
  assistance: TrialAssistance
  consentVersion: typeof TRIAL_LINK_CONSENT_VERSION
  scope: typeof TRIAL_LINK_SCOPE
  /** 대기 핸들 만료 시각(ISO) — 지나면 비연결로 끝난다 */
  pendingExpiresAt: string
}

export interface TrialPrepareResult {
  ok: true
  summary: TrialLinkSummary
}

export interface TrialClaimResult {
  ok: true
  status: 'linked'
  linkId: string
  linkedAt: string
  recordId: string | null
  /** 같은 계정의 응답 유실 재시도 — 저장된 원래 결과를 돌려준 것(재이관 없음) */
  replayed: boolean
}

export interface TrialDeclineResult {
  ok: true
  status: 'declined'
}

export interface TrialAbandonResult {
  ok: true
  status: 'abandoned'
}

/** 소유자의 연결된 체험 기록 — 기존 점수 · 학습기록과 분리해 보여 준다 */
export interface TrialLinkedRecord {
  recordId: string
  linkId: string
  itemId: typeof TRIAL_ITEM_ID
  choice: TrialChoice
  correct: boolean
  responseCount: number
  firstAt: string
  lastAt: string
  linkedAt: string
  assistance: TrialAssistance
  consentVersion: string
}

export interface TrialLinkedResultResponse {
  ok: true
  records: TrialLinkedRecord[]
}

// ── 오류 ───────────────────────────────────────────────────────────────
export type TrialLinkErrorCode =
  | 'gate_disabled'
  | 'bad_origin'
  | 'bad_request'
  | 'duplicate_cookie'
  | 'rate_limited'
  | 'unauthenticated'
  | 'no_chain'
  | 'chain_frozen'
  | 'chain_closed'
  | 'expired'
  | 'pending_missing'
  | 'pending_other_account'
  | 'already_linked_other'
  | 'consent_required'
  | 'store_unavailable'

export interface TrialLinkError {
  ok: false
  code: TrialLinkErrorCode
}

export const TRIAL_LINK_ERROR_STATUS: Record<TrialLinkErrorCode, number> = {
  gate_disabled: 404,
  bad_origin: 403,
  bad_request: 400,
  duplicate_cookie: 400,
  rate_limited: 429,
  unauthenticated: 401,
  no_chain: 404,
  chain_frozen: 409,
  chain_closed: 409,
  expired: 410,
  pending_missing: 404,
  pending_other_account: 403,
  already_linked_other: 409,
  consent_required: 400,
  store_unavailable: 503,
}

export type TrialLinkResponse<T> = T | TrialLinkError

// ── UI 가 부르는 어댑터 ────────────────────────────────────────────────
export interface TrialLinkClient {
  record(input: Omit<TrialRecordInput, 'op'>): Promise<TrialLinkResponse<TrialRecordResult>>
  prepare(): Promise<TrialLinkResponse<TrialPrepareResult>>
  claim(): Promise<TrialLinkResponse<TrialClaimResult>>
  decline(): Promise<TrialLinkResponse<TrialDeclineResult>>
  abandon(): Promise<TrialLinkResponse<TrialAbandonResult>>
  result(): Promise<TrialLinkResponse<TrialLinkedResultResponse>>
}

const ERROR_CODES = new Set<string>(Object.keys(TRIAL_LINK_ERROR_STATUS))

function asError(v: unknown): TrialLinkError {
  const code = (v as { code?: unknown } | null)?.code
  return { ok: false, code: typeof code === 'string' && ERROR_CODES.has(code) ? (code as TrialLinkErrorCode) : 'store_unavailable' }
}

/** fetch 기반 기본 어댑터 — 같은 출처 · 쿠키 포함. 네트워크 실패 · 모르는 응답은 store_unavailable(성공으로 보이지 않는다) */
export function createTrialLinkFetchClient(fetchImpl: typeof fetch = fetch): TrialLinkClient {
  async function call<T>(init: { method: 'GET' } | { method: 'POST'; body: TrialLinkRequest }): Promise<TrialLinkResponse<T>> {
    try {
      const res = await fetchImpl(TRIAL_LINK_API_PATH, {
        method: init.method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: init.method === 'POST' ? { 'content-type': 'application/json' } : undefined,
        body: init.method === 'POST' ? JSON.stringify(init.body) : undefined,
      })
      const json: unknown = await res.json().catch(() => null)
      if (res.ok && (json as { ok?: unknown } | null)?.ok === true) return json as T
      return asError(json)
    } catch {
      return { ok: false, code: 'store_unavailable' }
    }
  }
  return {
    record: (input) => call<TrialRecordResult>({ method: 'POST', body: { op: 'record', ...input } }),
    prepare: () => call<TrialPrepareResult>({ method: 'POST', body: { op: 'prepare' } }),
    claim: () =>
      call<TrialClaimResult>({
        method: 'POST',
        body: { op: 'claim', consent: { version: TRIAL_LINK_CONSENT_VERSION, scope: TRIAL_LINK_SCOPE, accept: true } },
      }),
    decline: () => call<TrialDeclineResult>({ method: 'POST', body: { op: 'decline' } }),
    abandon: () => call<TrialAbandonResult>({ method: 'POST', body: { op: 'abandon' } }),
    result: () => call<TrialLinkedResultResponse>({ method: 'GET' }),
  }
}
