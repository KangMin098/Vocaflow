// apps/web/src/lib/csat/method/ledger.ts
//
// 기준 원장(criteria) 참조 틀 — 유형 id 로 원장 한 항목을 읽는다(M5 표면 정리 · INBOX 2026-12-06 15:45 §4).
//   · 아직 어느 화면에도 연결하지 않는다. 원장 문장을 화면 글자로 채우는 일은 M4b 관문 뒤다.
//   · 빌드 시 읽을 원장 위치는 `LEDGER_BUILD_PATH`(docs/csat-learner/method/SURFACE_MAP.md 「원장 위치」).
//     그 파일은 관문 통과본만 둔다 — docs 쪽 작업본(criteria-v2.x.json)을 복사하지 않는다.
//   · 지금 활성 원장은 없다(`ACTIVE_LEDGER = null`) → `getCriteria` 는 null 을 돌려주고 화면은 기존 글자를 쓴다.

/** 관문 통과 원장이 놓일 자리(저장소 루트 기준). 지금은 파일이 없다. */
export const LEDGER_BUILD_PATH = 'apps/web/src/lib/csat/method/ledger/criteria.json'

export interface LedgerText {
  text: string
}

export interface LedgerStep {
  step: string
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
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

/** 원장 원본(JSON)을 검사해 받는다. 꼴이 틀리면 null — 틀린 원장으로 화면을 채우지 않는다. */
export function parseLedger(raw: unknown): CriteriaLedger | null {
  if (!isObj(raw) || !isObj(raw.types)) return null
  const meta = isObj(raw._meta) ? raw._meta : {}
  return { version: str(meta.version) ?? str(raw.version) ?? 'unknown', types: raw.types }
}

/** 지금 활성 원장 — M4b 관문 전이라 비어 있다. */
export const ACTIVE_LEDGER: CriteriaLedger | null = null

/**
 * 유형 id 로 원장 항목을 읽는다. 원장이 없거나 · 유형이 없거나 · 본질/들머리가 비면 null.
 * `ledger` 를 넘기지 않으면 활성 원장을 쓴다.
 */
export function getCriteria(typeId: string | null | undefined, ledger: CriteriaLedger | null = ACTIVE_LEDGER): TypeCriteria | null {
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
      return step ? { step, group: str(x.group) ?? undefined, n: num(x.n), ids: ids(x.ids) } : null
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
  }
}
