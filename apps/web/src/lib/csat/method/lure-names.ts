// apps/web/src/lib/csat/method/lure-names.ts
//
// 함정 이름 한 벌 — 원장 오답 갈래(INBOX 2026-12-06 18:15 ⓑ#7).
//   · 함정 이름 체계 6벌(atlas · understanding-check · 진단 C1–C9 · pattern-material · inquiry OPERATION · meaning-support facet)을
//     원장 v2.2 `lure_questions.group` 굵은 갈래 한 벌로 잇는다. 대응표 정본 = `ledger/lure-names.json`.
//   · 화면이 함정 이름을 보일 때는 이 모듈의 `lureName` 을 거친다 — 옛 이름이 그대로 화면에 나가지 않는다.
//   · 갈래별 물음은 원장(`getCriteria(typeId).lure_questions`)에서 읽는다. 이 파일에 문장을 쓰지 않는다.
import table from './ledger/lure-names.json'
import { getCriteria } from './ledger'
import ledgerRaw from './ledger/criteria.json'

const LEDGER_TYPE_IDS = Object.keys((ledgerRaw as { types: Record<string, unknown> }).types)

export type LureSystem = 'atlas' | 'diagnosis' | 'pattern' | 'inquiry' | 'facet'

/** 원장 오답 갈래 — 화면에 나가는 함정 이름은 이 목록뿐이다. */
export const LURE_BRANCHES: readonly string[] = table.branches
export const OTHER_BRANCH = '기타'
const BRANCH_SET = new Set(LURE_BRANCHES)
const SYSTEMS = table.systems as Record<LureSystem, Record<string, string | null>>

export const isLureBranch = (s: unknown): s is string => typeof s === 'string' && BRANCH_SET.has(s.trim())

/** 한 체계의 키 → 갈래. 오답 만드는 방법이 아닌 키(정답 쪽 바꿔 말하기)는 null. 모르는 키도 null. */
export function lureBranchOf(system: LureSystem, key: string | null | undefined): string | null {
  if (!key) return null
  const k = key.trim()
  if (BRANCH_SET.has(k)) return k
  const v = SYSTEMS[system]?.[k]
  return v ?? null
}

/** 어느 체계의 이름이든 갈래로. 이미 갈래면 그대로, 모르면 `fallback`(기본 null). */
export function lureName(raw: string | null | undefined, fallback: string | null = null): string | null {
  if (!raw) return fallback
  const k = raw.trim()
  if (BRANCH_SET.has(k)) return k
  for (const sys of Object.keys(SYSTEMS) as LureSystem[]) {
    const v = SYSTEMS[sys][k]
    if (v) return v
  }
  return fallback
}

/** 한 체계의 옛 키 목록 — 옛 이름으로 저장된 기록을 읽을 때. */
export const lureKeysOf = (system: LureSystem): string[] => Object.keys(SYSTEMS[system] ?? {})

/** 그 유형에서 이 갈래를 거르는 원장 물음 — 원장에 없으면 null. */
export function lureAsk(typeId: string | null | undefined, branch: string | null | undefined): string | null {
  if (!typeId || !branch) return null
  const c = getCriteria(typeId)
  return c?.lure_questions.find((q) => q.group === branch)?.ask ?? null
}

/** 유형을 모를 때 — 이 갈래를 가장 많이 받친 유형의 원장 물음. 없으면 null. */
export function lureAskAny(branch: string | null | undefined): string | null {
  if (!branch) return null
  let best: { ask: string; n: number } | null = null
  for (const t of LEDGER_TYPE_IDS) {
    for (const q of getCriteria(t)?.lure_questions ?? []) if (q.group === branch && (!best || (q.n ?? 0) > best.n)) best = { ask: q.ask, n: q.n ?? 0 }
  }
  return best?.ask ?? null
}

/** 옛 이름으로 센 줄들을 갈래로 합친다 — 수치는 더하고, 나머지 칸은 `merge` 가 정한다. */
export function foldByBranch<T>(rows: readonly T[], keyOf: (r: T) => string, merge: (into: T | undefined, row: T, branch: string) => T): Map<string, T> {
  const out = new Map<string, T>()
  for (const r of rows) {
    const b = lureName(keyOf(r), OTHER_BRANCH) as string
    out.set(b, merge(out.get(b), r, b))
  }
  return out
}

/** 화면에 찍을 함정 이름 — 언제나 갈래 한 벌. 대응표 밖 자유 이름은 「기타」. 값이 없으면 null. */
export function trapLabel(raw: string | null | undefined): string | null {
  return raw && raw.trim() ? lureName(raw, OTHER_BRANCH) : null
}
