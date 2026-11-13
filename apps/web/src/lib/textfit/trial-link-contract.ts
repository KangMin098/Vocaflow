// apps/web/src/lib/textfit/trial-link-contract.ts
//
// `/fit` 고정 예시 체험 → 계정 연결 다리의 **동결된 타입 · API 경계**(T-0359).
//   서버(trial-link-server) · UI(TrialLinkConsent · ReadingTrial 어댑터) · 픽스처가 모두 이 파일만 보고 맞춘다.
//   계약 정본: docs/r0/anon-account/CONTRACT.md §2(회전 체인 · 대기 핸들 · 동의 결속 · 첫 소비자 고정).
//
// 클라이언트에서도 import 한다 — 서버 비밀 · 서비스 키 · 쿠키 원문을 여기에 두지 않는다.
//   토큰은 오직 `__Host-` HttpOnly 쿠키로만 오간다. 본문 · URL · localStorage 로 운반하지 않는다.
//
// 두 관문 모두 기본 켜짐(2026-11-13 사용자 결정) — 값이 정확히 '0' 일 때만 꺼진다(isTrialLinkFlagOn 단일 판정).
//   NEXT_PUBLIC_FIT_TRIAL_LINK : 화면에 연결 흐름을 보일지(빌드 인라인).
//   FIT_TRIAL_LINK_ENABLED     : 서버가 새 저장 · 연결 연산을 받을지. 꺼져 있으면 특권 클라이언트를 만들기 전에 거부한다.
import { TRIAL_EXCERPT_SHA256, TRIAL_ITEM_ID } from './reading-trial'

// ── 관문 ───────────────────────────────────────────────────────────────
/** 관문 값 판정의 단일 출처 — '0' 이면 꺼짐, 그 밖(없음 포함)은 켜짐 */
export function isTrialLinkFlagOn(value: string | undefined): boolean {
  return value !== '0'
}

// NEXT_PUBLIC_* 는 리터럴 접근이어야 빌드에 인라인된다.
export const TRIAL_LINK_PUBLIC_ENABLED = isTrialLinkFlagOn(process.env.NEXT_PUBLIC_FIT_TRIAL_LINK)

/** 서버 관문 — 기본 켜짐, 정확히 '0' 일 때만 꺼진다 */
export function isTrialLinkServerEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return isTrialLinkFlagOn(env['FIT_TRIAL_LINK_ENABLED'])
}

// ── 경로 · 메서드 ──────────────────────────────────────────────────────
export const TRIAL_LINK_API_PATH = '/api/fit/trial'
/** 동의 화면(로그인 · 가입 뒤 next 로 돌아오는 곳) */
export const TRIAL_LINK_PAGE_PATH = '/fit/link'

// U01: prepare 는 대기 핸들 쿠키를 먼저 본다 — 같은 소유자의 열린 핸들이면 원래 요약 · 만료를 돌려준다(회전 · 청구 없음).
//   무효화된 익명 머리로는 복구하지 않는다(재사용 = 동결, 같은 계정도). P01: 성공 응답은 연산별 필수 필드를 검사한다.
// S01(봉인 보충): GET /api/fit/trial · GET /fit/link · RSC 렌더 · prefetch · refresh 는 **읽기 전용** —
//   쿠키 설정 · 회전 · prepare · 동의 · 거부 · 청구는 인증 · 출처 · 중복 쿠키 검사를 거친 POST 로만 한다.
//   서버 컴포넌트는 쿠키를 바꾸지 않는다(진입 링크는 prefetch={false} + 명시적 대기 UX).
//   옛 익명 머리 재사용 = 체인 동결 / 이미 소비된 대기 핸들의 같은 소유자 재시도 = 저장된 원래 결과(replayed) — 서로 다른 경로.
//   다른 소유자는 항상 거부. 연결 철회 · 보존 절차는 활성화 선행 조건(이 TASK 범위에서 관문 꺼짐 유지).
/** POST /api/fit/trial 의 연산 — 본문 `{ op, ... }` */
export type TrialLinkOp = 'record' | 'prepare' | 'claim' | 'decline' | 'abandon' | 'withdraw'
/** GET /api/fit/trial → 로그인 소유자의 연결된 체험 결과(TrialLinkedResultResponse) */
export const TRIAL_LINK_OPS: readonly TrialLinkOp[] = ['record', 'prepare', 'claim', 'decline', 'abandon', 'withdraw']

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

/** 철회(S03 · CONTRACT §2.2) — 자기 연결 하나를 비파괴 분리. 원장 · 동의 감사 기록은 남는다(전부 삭제 아님) */
export interface TrialWithdrawInput {
  op: 'withdraw'
  linkId: string
}

export type TrialLinkRequest =
  | TrialRecordInput
  | { op: 'prepare' }
  | TrialClaimInput
  | { op: 'decline' }
  | { op: 'abandon' }
  | TrialWithdrawInput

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

export interface TrialWithdrawResult {
  ok: true
  status: 'withdrawn'
  linkId: string
  withdrawnAt: string
  /** 같은 소유자의 반복 철회 — 처음 시각을 그대로 돌려준 것 */
  replayed: boolean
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
  | 'link_missing'
  | 'link_other_account'
  | 'link_withdrawn'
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
  link_missing: 404,
  link_other_account: 403,
  link_withdrawn: 410,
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
  withdraw(linkId: string): Promise<TrialLinkResponse<TrialWithdrawResult>>
  result(): Promise<TrialLinkResponse<TrialLinkedResultResponse>>
}

const ERROR_CODES = new Set<string>(Object.keys(TRIAL_LINK_ERROR_STATUS))

function asError(v: unknown): TrialLinkError {
  const code = (v as { code?: unknown } | null)?.code
  return { ok: false, code: typeof code === 'string' && ERROR_CODES.has(code) ? (code as TrialLinkErrorCode) : 'store_unavailable' }
}

// ── 성공 모양 검사(P01) — 필수 필드가 없거나 틀린 성공은 store_unavailable 로 본다 ──
type Obj = Record<string, unknown>
const str = (v: unknown) => typeof v === 'string' && v.length > 0
const time = (v: unknown) => str(v) && !Number.isNaN(Date.parse(v as string))
const count = (v: unknown, min = 0) => typeof v === 'number' && Number.isInteger(v) && v >= min
const choice = (v: unknown) => count(v, 1) && (v as number) <= 5

export const isTrialRecordResult = (d: Obj): boolean =>
  str(d.recordId) && time(d.recordedAt) && d.version === 1 && typeof d.correct === 'boolean' &&
  count(d.responseCount, 1) && d.assistance === 'guided' &&
  typeof d.answerKey === 'object' && d.answerKey !== null && str((d.answerKey as Obj).explanation_ko)

export const isTrialPrepareResult = (d: Obj): boolean => {
  const s = d.summary as Obj | undefined
  if (typeof s !== 'object' || s === null) return false
  const base =
    s.module === TRIAL_LINK_MODULE && s.itemId === TRIAL_ITEM_ID && (s.recordCount === 0 || s.recordCount === 1) &&
    count(s.responseCount) && s.assistance === 'guided' && s.consentVersion === TRIAL_LINK_CONSENT_VERSION &&
    s.scope === TRIAL_LINK_SCOPE && time(s.pendingExpiresAt)
  if (!base) return false
  return s.recordCount === 0
    ? (s.firstAt === null || time(s.firstAt)) && (s.lastAt === null || time(s.lastAt))
    : time(s.firstAt) && time(s.lastAt) && typeof s.latestCorrect === 'boolean' && count(s.responseCount, 1)
}

export const isTrialClaimResult = (d: Obj): boolean =>
  d.status === 'linked' && str(d.linkId) && time(d.linkedAt) && (d.recordId === null || str(d.recordId)) &&
  typeof d.replayed === 'boolean'

export const isTrialWithdrawResult = (d: Obj): boolean =>
  d.status === 'withdrawn' && str(d.linkId) && time(d.withdrawnAt) && typeof d.replayed === 'boolean'

export const isTrialLinkedResultResponse = (d: Obj): boolean =>
  Array.isArray(d.records) &&
  d.records.every((r: unknown) => {
    const x = r as Obj
    return (
      typeof x === 'object' && x !== null && str(x.recordId) && str(x.linkId) && x.itemId === TRIAL_ITEM_ID &&
      choice(x.choice) && typeof x.correct === 'boolean' && count(x.responseCount, 1) && time(x.firstAt) &&
      time(x.lastAt) && time(x.linkedAt) && x.assistance === 'guided' && str(x.consentVersion)
    )
  })

/** fetch 기반 기본 어댑터 — 같은 출처 · 쿠키 포함. 네트워크 실패 · 모르는 응답은 store_unavailable(성공으로 보이지 않는다) */
export function createTrialLinkFetchClient(fetchImpl: typeof fetch = fetch): TrialLinkClient {
  async function call<T>(
    init: { method: 'GET' } | { method: 'POST'; body: TrialLinkRequest },
    guard: (d: Obj) => boolean,
  ): Promise<TrialLinkResponse<T>> {
    try {
      const res = await fetchImpl(TRIAL_LINK_API_PATH, {
        method: init.method,
        credentials: 'same-origin',
        cache: 'no-store',
        headers: init.method === 'POST' ? { 'content-type': 'application/json' } : undefined,
        body: init.method === 'POST' ? JSON.stringify(init.body) : undefined,
      })
      const json: unknown = await res.json().catch(() => null)
      const d = json as Obj | null
      if (res.ok && d && typeof d === 'object' && d.ok === true) {
        return guard(d) ? (json as T) : { ok: false, code: 'store_unavailable' }
      }
      return asError(json)
    } catch {
      return { ok: false, code: 'store_unavailable' }
    }
  }
  return {
    record: (input) => call<TrialRecordResult>({ method: 'POST', body: { op: 'record', ...input } }, isTrialRecordResult),
    prepare: () => call<TrialPrepareResult>({ method: 'POST', body: { op: 'prepare' } }, isTrialPrepareResult),
    claim: () =>
      call<TrialClaimResult>({
        method: 'POST',
        body: { op: 'claim', consent: { version: TRIAL_LINK_CONSENT_VERSION, scope: TRIAL_LINK_SCOPE, accept: true } },
      }, isTrialClaimResult),
    decline: () => call<TrialDeclineResult>({ method: 'POST', body: { op: 'decline' } }, (d) => d.status === 'declined'),
    abandon: () => call<TrialAbandonResult>({ method: 'POST', body: { op: 'abandon' } }, (d) => d.status === 'abandoned'),
    withdraw: (linkId) => call<TrialWithdrawResult>({ method: 'POST', body: { op: 'withdraw', linkId } }, isTrialWithdrawResult),
    result: () => call<TrialLinkedResultResponse>({ method: 'GET' }, isTrialLinkedResultResponse),
  }
}
