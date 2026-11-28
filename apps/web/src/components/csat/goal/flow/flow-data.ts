// apps/web/src/components/csat/goal/flow/flow-data.ts
// 기존 v5 판정(goalEvidenceOf · 응답지 칸별 정오)을 흐름 장면 자료로 옮겨 적는다 — 새 점수 · 진단을 만들지 않는다.
import type { GoalReachView } from '../../../../lib/csat/map/v5/compose'
import type { GoalView } from '../../../../lib/csat/map/v5/load'
import type { BankView } from '../../../../lib/csat/map/v5/bank-server'
import { parseCell, taskOf, type CellId } from '../../../../lib/csat/map/v5/definition'
import { goalEvidenceOf, type EvidenceSheet } from '../../../../lib/csat/map/v5/goal-evidence'
import { shortBookLabel } from '../scene/scene-data'
import type { FlowData, FlowPoint } from './types'

/** 응답 · 먼저 볼 칸이 없으면 null — 부르는 쪽은 기존 화면을 그대로 둔다. */
export function goalFlowDataOf(view: GoalReachView, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[]): FlowData | null {
  if (view.stage !== 'ready') return null
  const base = goalEvidenceOf(view, goal, bank, sheets)
  const required = base.required as CellId[]
  const firstId = base.priority?.cell ?? null
  const first = firstId ? required.indexOf(firstId) : -1
  if (!required.length || first < 0) return null
  const index = new Map(required.map((id, i) => [id, i]))
  const points: FlowPoint[] = []
  const used = sheets.filter((s) => Object.values(s.cells).some((r) => r && r.length))
  used.forEach((s, t) => {
    // 문항 순서가 있으면 그대로, 없으면(옛 자료) 칸 순서대로 늘어놓는다
    const seq: CellId[] = s.seq ?? (Object.keys(s.cells) as CellId[]).flatMap((id) => (s.cells[id] ?? []).map(() => id))
    const cursor = new Map<CellId, number>()
    seq.forEach((id, item) => {
      const k = cursor.get(id) ?? 0
      cursor.set(id, k + 1)
      const ok = s.cells[id]?.[k]
      if (ok === undefined) return
      points.push({ sheet: t, item, cell: index.get(id) ?? -1, ok })
    })
  })
  if (!points.length) return null
  const m = goalEvidenceOf(view, goal, bank, sheets, firstId)
  const lessons = m.book && m.lesson && m.targetCell === firstId ? bank?.lessons[m.book.id] ?? [] : []
  return {
    score: view.current.score, grade: view.current.grade, targetGrade: goal?.targetGrade ?? null,
    sheets: used.map((_, i) => `${i + 1}회`),
    cells: required.map((id) => ({ id, name: taskOf(parseCell(id)!.task).name, stable: base.stable.includes(id) })),
    points, first,
    book: m.book && m.lesson && lessons.length
      ? { label: shortBookLabel(m.book.title), lessons: lessons.map((x) => ({ unitNo: x.unitNo, lessonNo: x.lessonNo, today: x.lessonId === m.lesson!.lessonId })) }
      : null,
  }
}
