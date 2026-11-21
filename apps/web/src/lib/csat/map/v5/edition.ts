// apps/web/src/lib/csat/map/v5/edition.ts
//
// 계획이 교재의 새 판을 따라간다(S49 · 검수 세션 결정 「가 = 새 판으로 잇는다」) — 순수 함수.
//   작업 A 가 판을 바꾸면 새 판 명세의 `spec.replaces` 가 바로 앞 판을 가리키고 앞 판은 `closed` 가 된다(지우지 않음).
//   · 계획 줄의 교재가 닫힌 판이고 학습자가 **아직 그 판의 꼭지를 시작하지 않았으면** 사슬을 따라 가장 새 열린 판으로 잇는다.
//   · **이미 꼭지를 시작한 판은 그대로 둔다** — 학습자가 하던 판을 끝까지(닫힌 판의 꼭지를 열어 주는 것은 은행 함수 몫 · 작업 A).
//   · 이미 닫힌(2주가 끝난) 계획 줄은 지난 기록이라 고치지 않는다. 학습 기록(꼭지 진행 · 풀이)은 건드리지 않는다.
//   잇기는 읽을 때 한다 — 저장된 계획 행은 고치지 않고, 학습자가 다음에 계획을 저장하면 새 판 id 가 그대로 저장된다.

import type { CellId } from './definition'
import type { PlanChoice, PlanLine, ProductPick } from './plan'

/** 은행 품목 한 행 — 판 사슬을 따라가는 데 쓰는 것만 */
export interface EditionRow { id: string; state: string; revision: number; title: string; replaces: string | null }

/** 학습자에게 알릴 판 바뀜 — moved: 새 판으로 이었다 · kept: 하던(닫힌) 판을 그대로 둔다(next = 열린 새 판 · 없으면 null) */
export type EditionNote =
  | { kind: 'moved'; cell: CellId; from: string; to: string }
  | { kind: 'kept'; cell: CellId; productId: string; next: string | null }

/** 새 판으로 이었을 때 학습자에게 하는 한 줄 */
export const EDITION_MOVED_SAYS = '교재가 시험 수준에 더 맞게 새 판으로 바뀌었어요.'
/** 하던 판을 그대로 풀 때 */
export const EDITION_KEPT_SAYS = '이 교재는 시험 수준에 더 맞게 새 판이 나왔어요 — 하던 판을 끝까지 풀어요. 지금까지 마친 꼭지는 그대로 남아요.'
/** 계획 표의 교재 곁 한 줄(하던 판이 닫혔을 때) — 새 판 이름을 알고 하던 판 이름과 다를 때만 함께 말한다(같은 이름이면 괄호가 차이를 못 보여 준다 · F 18:00) */
export const editionKeptPlanSays = (nextTitle: string | null, currentTitle?: string | null) =>
  `이 교재는 새 판이 나왔어요${nextTitle && nextTitle.trim() !== (currentTitle ?? '').trim() ? `(「${nextTitle}」)` : ''} — 하던 판을 끝까지 풀 수 있어요.`
/** 하던 판이 닫혀 남은 꼭지를 아직 열 수 없을 때(은행 함수가 닫힌 판의 꼭지를 받기 전) */
export const EDITION_WAITING_SAYS = '이 교재는 시험 수준에 더 맞게 새 판으로 바뀌었어요. 하던 판의 남은 꼭지를 이어 풀 수 있게 준비하고 있어요 — 지금까지 마친 꼭지는 그대로 남아요.'

/**
 * 그 품목의 가장 새 열린 판 — 열려 있으면 자기 자신. 닫혔으면 `replaces` 를 거꾸로(앞 판 → 새 판) 따라가 닿는 열린 판 가운데
 * 판 번호(revision)가 가장 큰 것. 열린 판에 닿지 못하면(새 판 없이 닫힘 · 모르는 품목) null.
 */
export function latestOpenEdition(rows: readonly EditionRow[], id: string): EditionRow | null {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const self = byId.get(id)
  if (self?.state === 'open') return self
  const next = new Map<string, EditionRow[]>()
  for (const r of rows) if (r.replaces) next.set(r.replaces, [...(next.get(r.replaces) ?? []), r])
  let best: EditionRow | null = null
  const seen = new Set([id]), queue = [id]
  while (queue.length) {
    for (const r of next.get(queue.shift()!) ?? []) {
      if (seen.has(r.id)) continue
      seen.add(r.id); queue.push(r.id)
      if (r.state === 'open' && (!best || r.revision > best.revision)) best = r
    }
  }
  return best
}

/** 닫힌 판을 가리키는 품목 id — 사슬을 읽어야 할 것들(열린 판 · 모르는 id 는 빠진다) */
export const closedProductIds = (rows: readonly EditionRow[], ids: readonly string[]) => [...new Set(ids)].filter((id) => rows.find((r) => r.id === id)?.state === 'closed')

const swap = (p: ProductPick, to: EditionRow): ProductPick => ({ ...p, id: to.id, title: to.title })

/**
 * 계획 줄 · 고른 것을 새 판으로 잇는다. started = 학습자가 꼭지를 하나라도 시작한 품목 id.
 * 돌려주는 notes 는 칸마다 하나 — 화면이 「이번 주에 할 것」 곁에 한 줄로 말한다.
 */
export function followEditions(lines: readonly PlanLine[], choices: readonly PlanChoice[], rows: readonly EditionRow[], started: ReadonlySet<string>): { lines: PlanLine[]; choices: PlanChoice[]; notes: EditionNote[] } {
  const notes: EditionNote[] = []
  const decide = (cell: CellId, p: ProductPick): ProductPick => {
    const row = rows.find((r) => r.id === p.id)
    if (!row || row.state !== 'closed') return p
    const to = latestOpenEdition(rows, p.id)
    if (started.has(p.id)) {
      if (!notes.some((n) => n.cell === cell)) notes.push({ kind: 'kept', cell, productId: p.id, next: to?.id ?? null })
      return p
    }
    if (!to) return p
    if (!notes.some((n) => n.cell === cell)) notes.push({ kind: 'moved', cell, from: p.id, to: to.id })
    return swap(p, to)
  }
  const outLines = lines.map((l) => (l.material === 'bank_product' && l.product && !l.closed ? { ...l, product: decide(l.cell, l.product) } : l))
  const outChoices = choices.map((c) => (c.product ? { ...c, product: decide(c.cell, c.product) } : c))
  return { lines: outLines, choices: outChoices, notes }
}
