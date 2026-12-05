// apps/web/src/components/csat/goal/scene/scene-data.ts
// 기존 v5 판정(goalEvidenceOf)을 장면 자료로 옮겨 적는다 — 새 점수 · 숙달 · 진단을 만들지 않는다.
import type { GoalReachView } from '../../../../lib/csat/map/v5/compose'
import type { GoalView } from '../../../../lib/csat/map/v5/load'
import type { BankView } from '../../../../lib/csat/map/v5/bank-server'
import type { CellId } from '../../../../lib/csat/map/v5/definition'
import { cellBookOf, goalEvidenceOf, type EvidenceSheet } from '../../../../lib/csat/map/v5/goal-evidence'
import type { GuideSceneData, SceneCell } from './types'

/** 「고3 · 수능 중심 의미 — 주제 · 요지 2주 · 2권째(원장 토막)」 → 「주제 · 요지 2주 · 2권째」 */
export function shortBookLabel(title: string): string {
  const tail = title.includes(' — ') ? title.split(' — ').slice(1).join(' — ') : title
  return tail.replace(/\s*\(.*\)\s*$/, '').trim()
}

export function guideSceneDataOf(view: GoalReachView, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[]): GuideSceneData {
  const base = goalEvidenceOf(view, goal, bank, sheets)
  // 길 순서 · 교재 유무는 roadOf · cellBookOf 하나만 쓴다(다른 화면과 같은 답)
  const missing: SceneCell[] = base.missing.map((c) => {
    const m = goalEvidenceOf(view, goal, bank, sheets, c.id as CellId)
    const own = m.focus?.cell === c.id && m.matches
    const rows = own ? m.focusSheets.slice(-2) : []
    const cb = cellBookOf(view, bank, c.id as CellId)
    return {
      id: c.id, name: c.name, correct: c.status.correct, n: c.status.n,
      sheets: rows.map((r, i) => ({ label: `${i + 1}차`, date: r.date, marks: r.rows })),
      gate: c.gate,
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
