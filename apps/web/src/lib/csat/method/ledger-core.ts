// apps/web/src/lib/csat/method/ledger-core.ts
//
// 기준 원장 — 타입 · 순수 함수만(JSON import 없음). 클라이언트 컴포넌트는 이 파일과 서버가 넘긴 조각(CriteriaSlice)만 쓴다.
//   원장 원본을 읽는 서버 쪽은 `./ledger`(getCriteria · criteriaSliceOf · ACTIVE_LEDGER).

import type { Takeaway } from '../takeaway-core'
import type { LureNameTable } from './lure-names-core'

export interface LedgerText {
  text: string
}

export interface LedgerStep {
  step: string
  /** 말하는 꼴 짧은 이름(걸음 제목) — 빌드본에는 늘 있다. 없으면 화면은 순번만 쓴다. */
  say?: string
  group?: string
  n?: number
  ids?: string[]
}

export interface LedgerCondition {
  when: string
  then: string
  n?: number
  pct?: number
  ids?: string[]
}

export interface LedgerLureQuestion {
  ask: string
  group?: string
  n?: number
  ids?: string[]
}

export interface LedgerBranch {
  ask: string
  /** 「예」일 때 따를 method 순번 */
  then: number[]
}

export interface LedgerMyth {
  myth: string
  verdict: string
  note?: string
}

/** 원장 한 유형 항목 — 화면이 쓸 여섯 칸만. 나머지 칸(basis · v1 · weak …)은 읽지 않는다. */
export interface TypeCriteria {
  typeId: string
  essence: string
  entry: string
  method: LedgerStep[]
  conditions: LedgerCondition[]
  lure_questions: LedgerLureQuestion[]
  myths: LedgerMyth[]
  /** 들머리 갈래 물음 — 위에서부터 묻고 처음 「예」인 갈래의 걸음을 따른다 */
  branches: LedgerBranch[]
  /** 모든 갈래가 「아니요」일 때 따를 method 순번 */
  otherwise: number[]
  /** 소표본 · 입력 결손으로 잠정인 유형 */
  provisional: boolean
}

export interface CriteriaLedger {
  version: string
  types: Record<string, unknown>
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const textOf = (v: unknown): string | null => (isObj(v) ? str(v.text) : str(v))
const list = <T>(v: unknown, pick: (x: Record<string, unknown>) => T | null): T[] =>
  Array.isArray(v) ? v.flatMap((x) => (isObj(x) ? (pick(x) ?? []) : [])) : []
const ids = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined)
const idxs = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x >= 0) : [])
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

/** 원장 원본(JSON)을 검사해 받는다. 꼴이 틀리면 null — 틀린 원장으로 화면을 채우지 않는다. */
export function parseLedger(raw: unknown): CriteriaLedger | null {
  if (!isObj(raw) || !isObj(raw.types)) return null
  const meta = isObj(raw._meta) ? raw._meta : {}
  return { version: str(meta.version) ?? str(raw.version) ?? 'unknown', types: raw.types }
}

/**
 * 유형 id 로 원장 항목을 읽는다. 원장이 없거나 · 유형이 없거나 · 본질/들머리가 비면 null.
 * 원장 원본은 부르는 쪽이 넘긴다(이 파일은 JSON 을 import 하지 않는다 — 클라이언트 조각에 원장이 실리지 않게).
 */
export function criteriaFrom(typeId: string | null | undefined, ledger: CriteriaLedger | null): TypeCriteria | null {
  if (!typeId || !ledger) return null
  const t = ledger.types[typeId]
  if (!isObj(t)) return null
  const essence = textOf(t.essence)
  const entry = textOf(t.entry)
  if (!essence || !entry) return null
  return {
    typeId,
    essence,
    entry,
    method: list(t.method, (x) => {
      const step = str(x.step)
      return step ? { step, say: str(x.say) ?? undefined, group: str(x.group) ?? undefined, n: num(x.n), ids: ids(x.ids) } : null
    }),
    conditions: list(t.conditions, (x) => {
      const when = str(x.when)
      const then = str(x.then)
      return when && then ? { when, then, n: num(x.n), pct: num(x.pct), ids: ids(x.ids) } : null
    }),
    lure_questions: list(t.lure_questions, (x) => {
      const ask = str(x.ask)
      return ask ? { ask, group: str(x.group) ?? undefined, n: num(x.n), ids: ids(x.ids) } : null
    }),
    myths: list(t.myths, (x) => {
      const myth = str(x.myth)
      const verdict = str(x.verdict)
      return myth && verdict ? { myth, verdict, note: str(x.note) ?? undefined } : null
    }),
    branches: isObj(t.entry)
      ? list(t.entry.branches, (x) => {
          const ask = str(x.ask)
          return ask ? { ask, then: idxs(x.then_method_index) } : null
        })
      : [],
    otherwise: isObj(t.entry) && isObj(t.entry.otherwise) ? idxs(t.entry.otherwise.then_method_index) : [],
    provisional: t.provisional === true,
  }
}

/**
 * 판단 전 화면이 받는 원장 조각 — 본질(`essence`) · 들머리 · 걸음(step · say) · 갈래 물음만. 오답 물음 · 통념 · 조건 · 한 줄은 싣지 않는다(공개 뒤 `lureBundleOf`).
 * `essence` 는 유형 수준 문장(「출제자는 …만든다」)이라 문항 정답이 아니다 — 유형 관문(seq 12 A2) 마지막 자막이 이것을 그대로 쓴다.
 */
export type CriteriaSlice = Pick<TypeCriteria, 'typeId' | 'essence' | 'entry' | 'branches' | 'otherwise' | 'provisional'> & { method: Pick<LedgerStep, 'step' | 'say'>[] }

export function sliceOfCriteria(c: TypeCriteria | null): CriteriaSlice | null {
  if (!c) return null
  return { typeId: c.typeId, essence: c.essence, entry: c.entry, branches: c.branches, otherwise: c.otherwise, provisional: c.provisional, method: c.method.map((m) => (m.say ? { step: m.step, say: m.say } : { step: m.step })) }
}

/** 기본 갈래의 걸음 차례 — 들머리 `otherwise` 순번, 없으면 원장 method 차례(유형 관문의 걸음 조각) */
export function defaultStepOrder(c: Pick<CriteriaSlice, 'otherwise' | 'method'>): number[] {
  const ok = c.otherwise.filter((i) => i < c.method.length)
  return ok.length ? ok : c.method.map((_, i) => i)
}

/** 공개 뒤 원장 묶음 — reveal 응답의 `ledger` 칸(서버 `lureBundleOf`). 판단 전에는 오지 않는다. */
export interface LureBundle {
  typeId: string
  essence: string
  lureQuestions: LedgerLureQuestion[]
  myths: LedgerMyth[]
  conditions: LedgerCondition[]
  /** 오답 갈래 이름표(`makeLureNames` 에 넘긴다) */
  names: LureNameTable
  takeaway: Takeaway | null
}
