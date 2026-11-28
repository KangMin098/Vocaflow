// apps/web/src/components/csat/goal/flow/__tests__/flow.test.ts
import { describe, expect, it } from 'vitest'
import { kiceScenes } from '../../../../../lib/csat/map/v5/__tests__/bases.fixtures'
import { composeGoalReach } from '../../../../../lib/csat/map/v5/compose'
import { evidenceSheetsOf } from '../../../../../lib/csat/map/v5/goal-evidence'
import type { GoalView } from '../../../../../lib/csat/map/v5/load'
import { goalFlowDataOf } from '../flow-data'
import { build, sayOf, N } from '../scenes'
import type { FlowData } from '../types'

const measure = (t: { s: string; size: number }) => t.s.length * t.size * 0.6

function fixture() {
  const input = kiceScenes().twoSheetsScore
  const view = composeGoalReach(input)
  const goal: GoalView = { ...input.goal!, versionId: input.goal!.versionId!, targetScore: null }
  const sheets = evidenceSheetsOf(input.records, view)
  return { view, goal, sheets }
}

describe('goal flow data (v5 engine, synthetic sheets)', () => {
  const { view, goal, sheets } = fixture()
  const data = goalFlowDataOf(view, goal, { offers: {}, lessons: {}, week: null }, sheets)!

  it('takes cells, order, stable and first from the engine', () => {
    expect(data).not.toBeNull()
    expect(data.cells.length).toBeGreaterThan(0)
    expect(data.cells[data.first].stable).toBe(false)
    expect(data.sheets.length).toBe(sheets.filter((s) => Object.keys(s.cells).length).length)
    // 칸별 맞음 수 = 응답지의 칸별 정오 합
    for (const [i, c] of data.cells.entries()) {
      const fromSheets = sheets.flatMap((s) => s.cells[c.id as keyof typeof s.cells] ?? [])
      const mine = data.points.filter((p) => p.cell === i)
      expect(mine.length).toBe(fromSheets.length)
      expect(mine.filter((p) => p.ok).length).toBe(fromSheets.filter(Boolean).length)
    }
  })

  it('shows 「교재 준비 중」 when no book is linked', () => {
    expect(data.book).toBeNull()
    expect(sayOf(data)[4]).toContain('준비 중')
  })

  it('returns null without responses (the caller keeps the old screen)', () => {
    expect(goalFlowDataOf(view, goal, null, [])).toBeNull()
  })
})

const synth = (sheets: number, perCell: number, lessons: number): FlowData => ({
  score: 62, grade: 4, targetGrade: 2, sheets: [...Array(sheets)].map((_, i) => `${i + 1}회`),
  cells: [...Array(14)].map((_, i) => ({ id: `C${i}`, name: `칸${i}`, stable: ![4, 8, 11].includes(i) })),
  points: [...Array(sheets)].flatMap((_, t) => [...Array(14 * perCell)].map((__, item) => ({ sheet: t, item, cell: item % 15 === 14 ? -1 : item % 14, ok: (item + t) % 3 !== 0 }))),
  first: 4,
  book: lessons ? { label: '주제 · 요지', lessons: [...Array(lessons)].map((_, i) => ({ unitNo: Math.floor(i / 3) + 1, lessonNo: (i % 3) + 1, today: i === 0 })) } : null,
})

describe('flow scenes layout', () => {
  for (const [W, H] of [[390, 784], [1440, 800]]) {
    for (const d of [synth(2, 3, 12), synth(1, 3, 0), synth(3, 4, 20)]) {
      it(`keeps every point and stays inside ${W}×${H} (sheets ${d.sheets.length})`, () => {
        const b = build(d, W, H, measure)
        expect(b.scenes.length).toBe(N)
        for (const sc of b.scenes) {
          expect(sc.p.length).toBe(d.points.length)
          expect(sc.cells.length).toBe(d.book?.lessons.length ?? 0)
          for (const p of sc.p) if (p.a > 0) {
            expect(p.x - p.r).toBeGreaterThanOrEqual(0)
            expect(p.x + p.r).toBeLessThanOrEqual(W)
            expect(p.y - p.r).toBeGreaterThanOrEqual(0)
            expect(p.y + p.r).toBeLessThanOrEqual(H)
          }
          for (const c of sc.cells) if (c.a > 0) { expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x + c.w).toBeLessThanOrEqual(W + 0.5) }
        }
      })
    }
  }
  it('has only numbers and labels as text (no sentences)', () => {
    const b = build(synth(2, 3, 12), 1440, 800, measure)
    for (const sc of b.scenes) for (const t of sc.tx) expect(t.s.length).toBeLessThanOrEqual(14)
  })
})
