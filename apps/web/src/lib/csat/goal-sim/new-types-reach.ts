// apps/web/src/lib/csat/goal-sim/new-types-reach.ts
//
// 새 유형 권이 열릴 때 「교재 0칸」 과 「약한 학습자 계획에 실제로 배정되는가」 를 다시 재는 계산(작업 B · 2026-11-21) — 순수 함수.
//   · 0칸 = 그 기준의 독해 칸(듣기 L 제외) 가운데 offersForCell 이 한 권도 내지 않는 칸(정확 · 이웃 모두 없음 — B_EMPTY_CELLS 의 0칸 20 과 같은 뜻).
//     exactOnly 면 정확 단 교재가 없는 칸(이웃만 있는 칸도 0칸으로 센다).
//     칸 모집단 = 그 기준의 실제 기출 문항이 있는 칸(cellTypeMix 합 > 0) — 기출 0 칸은 대상 밖이라 세지 않는다.
//   · 가상 권 주입(assume) = 아직 안 열린 권을 「type:basis」 로 열린 것처럼 넣는다(과제는 그 유형의 과제 · 칸 대응은 bank.ts 그대로).
//   · 배정 = 모의 결과 회차에서 지도가 짚은 칸(안정 아님)이 실제로 약하고 그 칸에 보이는 권이 있을 때(long-loop 의 교재 장부와 같은 규칙 · exactOnly 면 정확 단만).
// **합성 · AI 모형이며 실제 학습자가 아니다.** DB · 파일 · 시계 없음.

import { FACTORY_TYPE, cellTypeMix, offersForCell, type BankOffer } from '@/lib/csat/map/v5/bank'
import { cellId, parseCell, taskOf, taskOfType, tasksOf, type Basis, type CellId, type Level } from '@/lib/csat/map/v5/definition'

export const BASES: readonly Basis[] = ['g1', 'g2', 'kice3']
/** 개발 DB bank_product 한 행(필요한 칸만) */
export interface ProductRow { id: string; state?: string; basis: string; map_task?: string | null; item_types: string[] }
export interface Assume { type: string; basis: Basis }

/** 「long_reference:kice3,grammar_choice:g2」 → 목록. basis 생략(long_reference)이면 세 기준 모두 */
export function parseAssume(s: string | null | undefined): Assume[] {
  if (!s) return []
  return s.split(',').map((x) => x.trim()).filter(Boolean).flatMap((x) => {
    const [type, b] = x.split(':')
    if (!FACTORY_TYPE[type]) throw new Error(`모르는 유형 ${type}`)
    if (b && !BASES.includes(b as Basis)) throw new Error(`모르는 기준 ${b}`)
    return (b ? [b as Basis] : BASES).map((basis) => ({ type, basis }))
  })
}

const offerOfRow = (r: ProductRow, mapTask?: string): BankOffer => ({
  id: r.id, title: r.id, basis: r.basis as Basis, mapTask: mapTask ?? String(r.map_task ?? ''), itemTypes: r.item_types,
  units: 1, lessonsPerUnit: 1, itemsPerLesson: 1, lessonMinutes: 1, passageBand: 'in', passageVlAvg: null, edition: 1,
})
/** 열린 권 + 가상 권 → 교재 목록 */
export function offersOf(rows: readonly ProductRow[], assume: readonly Assume[] = []): BankOffer[] {
  const open = rows.filter((r) => (r.state ?? 'open') === 'open' && BASES.includes(r.basis as Basis) && r.item_types.length).map((r) => offerOfRow(r))
  const virt = assume.map((a, i) => offerOfRow({ id: `assume-${i}-${a.type}-${a.basis}`, basis: a.basis, item_types: [a.type] }, taskOfType(FACTORY_TYPE[a.type]) ?? ''))
  return [...open, ...virt]
}

/** 그 기준에서 기출 문항이 있는 독해 칸 */
export function readingCells(basis: Basis): CellId[] {
  return tasksOf(basis).filter((t) => t.section === 'reading').flatMap((t) => ([1, 2, 3, 4] as Level[]).map((lv) => cellId(t.id, lv)))
    .filter((c) => cellTypeMix(basis, c).reduce((a, m) => a + m.n, 0) > 0)
}
export const hasOffer = (offers: readonly BankOffer[], basis: Basis, cell: CellId, byBasis: boolean, exactOnly = false) =>
  offersForCell(offers.filter((o) => o.basis === basis), basis, cell, new Set(), byBasis).some((o) => !exactOnly || o.tier === 'exact')
/** 0칸 목록 */
export function emptyCells(offers: readonly BankOffer[], basis: Basis, byBasis = true, exactOnly = false): CellId[] {
  return readingCells(basis).filter((c) => !hasOffer(offers, basis, c, byBasis, exactOnly))
}

/** 모의 결과(run.mts runs-*.json)의 한 회차에서 필요한 것만 */
export interface SimRound { pointed: { cell: string; state: string; trulyWeak: boolean | null }[] }
export interface CellDemand { pointed: number; weak: number; assigned: number }
/** 칸마다 짚힌 회차 · 그중 실제 약한 회차 · 그중 권이 배정되는 회차 */
export function demandOf(rounds: readonly SimRound[], offers: readonly BankOffer[], basis: Basis, byBasis = true, exactOnly = false): Record<string, CellDemand> {
  const out: Record<string, CellDemand> = {}
  const has = new Map<string, boolean>()
  for (const s of rounds) {
    for (const p of s.pointed) {
      const c = parseCell(p.cell as CellId)
      if (!c || taskOf(c.task)?.section !== 'reading') continue
      const d = (out[p.cell] ??= { pointed: 0, weak: 0, assigned: 0 })
      d.pointed++
      if (p.trulyWeak !== true) continue
      d.weak++
      if (!has.has(p.cell)) has.set(p.cell, hasOffer(offers, basis, p.cell as CellId, byBasis, exactOnly))
      if (p.state !== 'stable' && has.get(p.cell)) d.assigned++
    }
  }
  return out
}
