// apps/web/src/lib/learner/r0-single-mc-contract.ts
//
// R0 출처 결속 단일 5지선다(R0-SOURCE-BOUND-SINGLE-MC-20261101) — 순수 계약과 형식 이음매.
//
// 무엇을 하나: 부모가 넘긴 **키 없는** 표시 문항 · 보는 맥락 태그 · 호출자가 발급한 시도 ID 를 하나의 결속으로 묶고,
//   어댑터가 돌려준 영수증이 그 결속과 고른 번호(1..5)에 **모두** 맞을 때만 결과로 인정한다.
// 무엇을 하지 않나: 서버 · 네트워크 · DB · 저장 · 원격 측정 · 정답 키. 이 파일은 클라이언트 번들에 들어가므로
//   검토 키(review-keys.json 등)를 import 하지 않는다. 보는 맥락 태그는 화면 낡음 방지용이지 인증 증거가 아니다 —
//   실제 서버 권한 확인은 이후 서버 계약이 맡는다.
// 결과는 이 과제 하나의 이진 판정(met/unmet)이다. unmet 은 「이 기준 미충족」이지 영어 실력 전체의 실패가 아니다.

/** 문항 출처 결속 — 초안 · 출처 · 발췌 · 프롬프트 판본 · 루브릭 개정(불투명). */
export interface R0SourceBinding {
  draftId: string
  sourceId: string
  excerptId: string
  promptVersion: string
  rubricRevision: string
}

/** 화면 한 번의 전체 결속 — 출처 + 보는 맥락 + 시도. 하나라도 바뀌면 다른 과제다. */
export interface R0TaskBinding extends R0SourceBinding {
  viewerContext: string
  attemptId: string
}

/** 학습자에게 보여 줄 문항 — 지문 · 묻는 말 · 선택지 다섯뿐. 정답 · 해설 필드는 형식에 없다. */
export interface R0SingleMcDisplayItem extends R0SourceBinding {
  passage: string
  stemKo: string
  choices: [string, string, string, string, string]
}

export type R0Eligibility = 'eligible' | 'hold' | 'unknown'

export type R0Result = 'met' | 'unmet'

/** 어댑터 요청 — 결속 전체와 첫 응답 번호. */
export interface R0SubmitRequest {
  binding: R0TaskBinding
  chosen: number
}

/**
 * 주입 어댑터. 기본값은 연결 안 됨(UNROUTED) — 제출 자체가 열리지 않는다.
 * submit · readStatus 의 반환값은 신뢰하지 않는 값(unknown)으로 받아 `checkReceipt` 로만 해석한다.
 * readStatus 는 **같은 시도** 의 상태를 읽을 뿐 새 시도를 만들지 않는다.
 */
export interface R0SingleMcAdapter {
  routed: boolean
  submit?: (req: R0SubmitRequest) => Promise<unknown>
  readStatus?: (req: R0SubmitRequest) => Promise<unknown>
}

export const UNROUTED_ADAPTER: R0SingleMcAdapter = Object.freeze({ routed: false })

const BINDING_FIELDS = ['draftId', 'sourceId', 'excerptId', 'promptVersion', 'rubricRevision', 'viewerContext', 'attemptId'] as const

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

/** 결속 필드 일곱 개가 모두 비어 있지 않은 문자열인가. */
export function isValidBinding(b: unknown): b is R0TaskBinding {
  if (!b || typeof b !== 'object') return false
  const o = b as Record<string, unknown>
  return BINDING_FIELDS.every((k) => nonEmpty(o[k]))
}

/** 결속 동일성 키 — 순서 고정 배열. 문자열 이어 붙이기는 경계가 모호해 쓰지 않는다. */
export function bindingKey(b: R0TaskBinding): string {
  return JSON.stringify(BINDING_FIELDS.map((k) => b[k]))
}

export function isValidChoice(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5
}

/**
 * 학습자 투영 — 들어온 값에서 표시 필드만 새 객체로 옮긴다. 정답 · 해설 · 그 밖의 키는 따라오지 않는다.
 * 하나라도 모자라면(빈 지문 · 선택지 5개 아님 · 빈 선택지 · 빈 식별자) null — 화면은 보류한다.
 */
export function toLearnerItem(raw: unknown): R0SingleMcDisplayItem | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const ids = ['draftId', 'sourceId', 'excerptId', 'promptVersion', 'rubricRevision'] as const
  if (!ids.every((k) => nonEmpty(o[k]))) return null
  if (!nonEmpty(o.passage) || !nonEmpty(o.stemKo)) return null
  const choices = o.choices
  if (!Array.isArray(choices) || choices.length !== 5 || !choices.every(nonEmpty)) return null
  return {
    draftId: o.draftId as string,
    sourceId: o.sourceId as string,
    excerptId: o.excerptId as string,
    promptVersion: o.promptVersion as string,
    rubricRevision: o.rubricRevision as string,
    passage: o.passage as string,
    stemKo: o.stemKo as string,
    choices: [...(choices as string[])] as R0SingleMcDisplayItem['choices'],
  }
}

/** 표시 문항 + 보는 맥락 + 시도 ID → 결속. 하나라도 비면 null. */
export function makeBinding(item: R0SingleMcDisplayItem, viewerContext: string, attemptId: string): R0TaskBinding | null {
  const b: R0TaskBinding = {
    draftId: item.draftId,
    sourceId: item.sourceId,
    excerptId: item.excerptId,
    promptVersion: item.promptVersion,
    rubricRevision: item.rubricRevision,
    viewerContext,
    attemptId,
  }
  return isValidBinding(b) ? b : null
}

export type R0ReceiptCheck =
  | { kind: 'result'; result: R0Result }
  /** 어댑터가 「아직 모름」을 명시 — 같은 시도의 상태 확인만 허용 */
  | { kind: 'unknown' }
  /** 형식이 안 맞거나 결속 · 번호가 다르다 — 결과를 보이지 않고 보류 */
  | { kind: 'mismatch' }

/**
 * 영수증 판정. `{ status: 'unknown' }` 은 미확정, 결과 영수증은 결속 일곱 필드와 chosen 이 모두 같고
 * result 가 met/unmet 일 때만 인정한다. 영수증에 정답 · 해설이 섞여 와도 여기서 읽지 않는다.
 */
export function checkReceipt(raw: unknown, binding: R0TaskBinding, chosen: number): R0ReceiptCheck {
  if (raw === null || raw === undefined) return { kind: 'unknown' }
  if (typeof raw !== 'object') return { kind: 'mismatch' }
  const o = raw as Record<string, unknown>
  if (o.status === 'unknown') return { kind: 'unknown' }
  if (o.status !== 'settled') return { kind: 'mismatch' }
  if (!BINDING_FIELDS.every((k) => o[k] === binding[k])) return { kind: 'mismatch' }
  if (!isValidChoice(o.chosen) || o.chosen !== chosen) return { kind: 'mismatch' }
  if (o.result !== 'met' && o.result !== 'unmet') return { kind: 'mismatch' }
  return { kind: 'result', result: o.result }
}
