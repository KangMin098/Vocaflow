// apps/web/src/lib/csat/method/reveal-ledger.ts
//
// 공개 뒤에만 보내는 원장 자료(서버 전용) — 오답 물음 · 통념 · 오답 갈래 이름표 · 가져갈 한 줄.
//   판단 전 클라이언트 조각에는 `criteriaSliceOf`(들머리 · 걸음 · 갈래 물음)만 싣고, 이 묶음은 reveal 응답(정답 노출 뒤)으로만 나간다.
import type { LureBundle } from './ledger-core'
import { getCriteria } from './ledger'
import { LURE_NAME_TABLE } from './lure-names'
import { takeawayOf } from '../takeaway'

export function lureBundleOf(typeId: string | null | undefined): LureBundle | null {
  const c = getCriteria(typeId)
  if (!typeId || !c) return null
  return { typeId, essence: c.essence, lureQuestions: c.lure_questions, myths: c.myths, conditions: c.conditions, names: LURE_NAME_TABLE, takeaway: takeawayOf(typeId) }
}
