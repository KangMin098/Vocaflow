// apps/web/src/lib/csat/method/ledger.ts
//
// 기준 원장(criteria) 참조 틀 — 유형 id 로 원장 한 항목을 읽는다(M5 표면 정리 · INBOX 2026-12-06 15:45 §4).
//   · M4b 관문 통과(INBOX 2026-12-06 16:05 §1) — 활성 원장 = 기준 v2.2 빌드본(`LEDGER_BUILD_PATH`).
//   · 빌드본은 `scripts/csat/method/m5/build-ledger.mjs` 가 docs 작업본에서 학습자 칸만 걷어 만든다(손으로 고치지 않는다).
//   · 원장에 없는 유형은 `getCriteria` 가 null → 화면은 기존 글자를 쓴다.
import builtLedger from './ledger/criteria.json'

/** 관문 통과 원장 빌드본 자리(저장소 루트 기준). */
export const LEDGER_BUILD_PATH = 'apps/web/src/lib/csat/method/ledger/criteria.json'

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

/** 지금 활성 원장 — 기준 v2.2 빌드본. 꼴이 틀리면 null(화면은 기존 글자). */
export const ACTIVE_LEDGER: CriteriaLedger | null = parseLedger(builtLedger)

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
