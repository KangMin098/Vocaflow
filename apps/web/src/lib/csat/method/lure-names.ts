// apps/web/src/lib/csat/method/lure-names.ts
//
// 함정 이름 한 벌 — 원장 오답 갈래(INBOX 2026-12-06 18:15 ⓑ#7).
//   · 함정 이름 체계 6벌(atlas · understanding-check · 진단 C1–C9 · pattern-material · inquiry OPERATION · meaning-support facet)을
//     원장 v2.2 `lure_questions.group` 굵은 갈래 한 벌로 잇는다. 대응표 정본 = `ledger/lure-names.json`.
//   · 화면이 함정 이름을 보일 때는 이 모듈의 `lureName` 을 거친다 — 옛 이름이 그대로 화면에 나가지 않는다.
//   · 갈래별 물음은 원장(`getCriteria(typeId).lure_questions`)에서 읽는다. 이 파일에 문장을 쓰지 않는다.
import table from './ledger/lure-names.json'
import sayTable from './lure-say.json'
import { getCriteria } from './ledger'
import ledgerRaw from './ledger/criteria.json'

import { makeLureNames, OTHER_BRANCH, type LureNameTable, type LureSystem } from './lure-names-core'

export { makeLureNames, OTHER_BRANCH, type LureNameTable, type LureSystem }

const LEDGER_TYPE_IDS = Object.keys((ledgerRaw as { types: Record<string, unknown> }).types)

/** 원장 대응표 원본(서버 · 공개 뒤 응답 `lureBundleOf` 가 싣는다) */
export const LURE_NAME_TABLE = table as LureNameTable
const N = makeLureNames(LURE_NAME_TABLE)

/** 원장 오답 갈래 — 화면에 나가는 함정 이름은 이 목록뿐이다. */
export const LURE_BRANCHES: readonly string[] = N.LURE_BRANCHES
export const isLureBranch = N.isLureBranch
export const lureBranchOf = N.lureBranchOf
export const lureName = N.lureName
export const lureKeysOf = N.lureKeysOf
export const foldByBranch = N.foldByBranch
export const trapLabel = N.trapLabel

/** 갈래를 소리 내어 부르는 말(강의 조각이 부르는 말과 같다 · `lure-say.json`) — 화면에 **보이는** 이름은 이것을 쓴다. 갈래 원이름은 키로만 쓴다. */
const SAY = (sayTable as { say: Record<string, string> }).say
export const lureSay = (branch: string): string => SAY[branch] ?? branch
/** 받은 함정 이름(옛 이름 · 갈래 이름) → 화면 · 강의가 같이 쓰는 말. 이름이 없으면 null */
export const trapSay = (raw: string | null | undefined): string | null => {
  const b = N.trapLabel(raw)
  return b ? lureSay(b) : null
}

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
  return best?.ask ?? LURE_NAME_TABLE.added?.[branch] ?? null
}
