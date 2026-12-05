// apps/web/src/components/csat/goal/scene/scene-data.ts
// 기존 v5 판정(goalEvidenceOf)을 장면 자료로 옮겨 적는다 — 새 점수 · 숙달 · 진단을 만들지 않는다.
import type { GoalReachView } from '../../../../lib/csat/map/v5/compose'
import type { GoalView } from '../../../../lib/csat/map/v5/load'
import type { BankView } from '../../../../lib/csat/map/v5/bank-server'
import { STABLE_MIN_ITEMS, type CellId } from '../../../../lib/csat/map/v5/definition'
import { cellBookOf, goalEvidenceOf, type EvidenceSheet } from '../../../../lib/csat/map/v5/goal-evidence'
import type { GuideSceneData, SceneCell } from './types'

/** 「고3 · 수능 중심 의미 — 주제 · 요지 2주 · 2권째(원장 토막)」 → 「주제 · 요지 2주 · 2권째」 */
export function shortBookLabel(title: string): string {
  const tail = title.includes(' — ') ? title.split(' — ').slice(1).join(' — ') : title
  return tail.replace(/\s*\(.*\)\s*$/, '').trim()
}

/** 걸음 = 교재 꼭지 목록의 마친 수 / 전체 — 꼭지 화면의 「이 교재 마친 꼭지」와 같은 목록. 교재가 없으면 null */
export function stepsOf(lessons: readonly { done: boolean }[]): { done: number; total: number } | null {
  return lessons.length ? { done: lessons.filter((l) => l.done).length, total: lessons.length } : null
}

/** 다 맞았지만 문항 수가 안정 기준 전인 자리 → 더 볼 문항 수. 본 문항이 없으면 'none'. 그 밖은 0(판정은 그대로 — 그리기만) */
export function shortOf(correct: number, n: number): number | 'none' {
  if (n === 0) return 'none'
  return correct === n && n < STABLE_MIN_ITEMS ? STABLE_MIN_ITEMS - n : 0
}

/** 이 교재가 놓인 남은 자리(꼭지 완료 장면용) — 계획 줄의 교재가 먼저, 없으면 그 자리 교재로 고른 것. 찾지 못하면 null */
export function walkCellOf(view: GoalReachView, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[], productId: string): SceneCell | null {
  const data = guideSceneDataOf(view, goal, bank, sheets)
  const planned = view.lines.find((l) => !l.closed && l.product?.id === productId)?.cell
  const id = planned && data.missing.some((c) => c.id === planned) ? planned : data.missing.find((c) => cellBookOf(view, bank, c.id as CellId).book?.id === productId)?.id
  return data.missing.find((c) => c.id === id) ?? null
}

/** 길에 줄로 크게 서는 자리 수 — 「먼저」 하나와 그다음 둘(06 묶음 3 · 10 §5). 나머지는 작은 기둥 */
export const SCENE_ROWS = 3

/** 길에 줄로 그릴 자리와 작은 기둥으로 둘 자리. 기둥에서 고른 자리는 줄 맨 아래에 열린다(순서 · 판정은 그대로) */
export function sceneRowsOf(missing: readonly SceneCell[], selected: string | null): { rows: SceneCell[]; rest: SceneCell[] } {
  const top = missing.slice(0, SCENE_ROWS)
  const rest = missing.slice(SCENE_ROWS)
  const picked = rest.find((c) => c.id === selected)
  return { rows: picked ? [...top, picked] : top, rest }
}

export function guideSceneDataOf(view: GoalReachView, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[]): GuideSceneData {
  const base = goalEvidenceOf(view, goal, bank, sheets)
  // 길 순서 · 교재 유무는 roadOf · cellBookOf 하나만 쓴다(다른 화면과 같은 답)
  const missing: SceneCell[] = base.missing.map((c) => {
    const m = goalEvidenceOf(view, goal, bank, sheets, c.id as CellId)
    const own = m.focus?.cell === c.id && m.matches
    const rows = own ? m.focusSheets.slice(-2) : []
    const cb = cellBookOf(view, bank, c.id as CellId)
    const hasBook = !!cb.book && cb.kind !== 'none'
    return {
      id: c.id, name: c.name, correct: c.status.correct, n: c.status.n,
      sheets: rows.map((r, i) => ({ label: `${i + 1}차`, date: r.date, marks: r.rows })),
      gate: c.gate,
      steps: stepsOf(hasBook ? cb.lessons : []),
      short: shortOf(c.status.correct, c.status.n),
      // 교재가 있으면(정확 · 비슷한 · 다 마침) 꼭지 목록이 아직 안 읽혔어도 이름은 보인다 — 다른 화면과 같은 답(08 §6)
      book: cb.book && cb.kind !== 'none'
        ? { kind: cb.kind, label: `${cb.kind === 'neighbor' ? '비슷한 교재 · ' : ''}${shortBookLabel(cb.book.title)}`, lessons: cb.lessons.map((x) => ({ unitNo: x.unitNo, lessonNo: x.lessonNo, items: x.items, done: x.done, today: x.lessonId === cb.lesson?.lessonId })) }
        : null,
    }
  })
  return {
    score: view.current.score, grade: view.current.grade, targetGrade: goal?.targetGrade ?? null,
    road: [...base.stable.map((id) => ({ id, stable: true })), ...missing.map((c) => ({ id: c.id, stable: false }))],
    missing,
    firstId: base.road.firstCell,
  }
}
