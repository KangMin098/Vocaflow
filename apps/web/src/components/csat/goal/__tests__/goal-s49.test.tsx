// apps/web/src/components/csat/goal/__tests__/goal-s49.test.tsx
// S49 — 교재가 새 판으로 바뀌었을 때 「이번 주에 할 것」 의 한 줄: 새 판으로 이었음 · 하던 판을 끝까지 · 하던 판의 남은 꼭지를 아직 못 엶.
import { describe, expect, it } from 'vitest'

import { lessonRowsOf, offerOf, offersForCell, weekTasksOf } from '@/lib/csat/map/v5/bank'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { composeGoalReach, type FrozenPlan } from '@/lib/csat/map/v5/compose'
import { EDITION_KEPT_SAYS, EDITION_MOVED_SAYS, EDITION_WAITING_SAYS, type EditionNote } from '@/lib/csat/map/v5/edition'
import { base, items, rec } from '@/lib/csat/map/v5/__tests__/bases.fixtures'

import { GoalReachScreen } from '../GoalReachScreen'
import { renderScreen } from './bank-golden.fixture'

const P = '11111111-2222-4333-8444-555555555555'
const L = (n: number) => `aaaaaaaa-bbbb-4ccc-8ddd-${String(n).padStart(12, '0')}`
const offer = offersForCell([offerOf({ id: P, title: '주제 · 요지 연습 1', basis: 'kice3', map_task: 'R3', item_types: ['topic', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3.1, edition: 1 })!], 'kice3', 'R3-D2')[0]
const sheet = rec('e1', '2026-10-30', 'kice3', [items('R3-D2', 1, 3), items('R2-D2', 1, 3)])
const first = composeGoalReach(base({ records: [sheet], choices: [{ cell: 'R3-D2', product: { id: P, title: '주제 · 요지 연습 1', lessonsPerWeek: 2 } }] }))
const frozen: FrozenPlan = { savedAt: '2026-11-01T03:00:00.000Z', goalVersionId: 1, lines: first.lines, alloc: first.alloc! }
const view = composeGoalReach(base({ records: [sheet], planAsOf: '2026-11-01T03:00:00.000Z', frozen, asOf: '2026-11-03T03:00:00.000Z' }))
const outline = Array.from({ length: 8 }, (_, i) => ({ unit_no: i < 4 ? 1 : 2, item_type: 'topic', lesson_id: L(i + 1), lesson_no: (i % 4) + 1, est_minutes: 9, item_count: 2 }))
const progress = Array.from({ length: 8 }, (_, i) => ({ lesson_id: L(i + 1), unit_no: i < 4 ? 1 : 2, lesson_no: (i % 4) + 1, done: i < 3, correct: 1, attempted: i < 3 ? 2 : 0, last_at: i < 3 ? '2026-11-02T05:00:00.000Z' : null }))
const render = (outlineRows: typeof outline, note: EditionNote) => {
  const lessons = { [P]: lessonRowsOf(outlineRows, progress) }
  const bank: BankView = { offers: { 'R3-D2': [offer] }, week: weekTasksOf(view.lines, view.progress, lessons, [note]), lessons }
  return renderScreen(GoalReachScreen as never, { initial: view, bank })
}

describe('새 판 한 줄(S49)', () => {
  it('새 판으로 이었으면 「교재가 시험 수준에 더 맞게 새 판으로 바뀌었어요.」 · 다음 꼭지는 그대로', () => {
    const html = render(outline, { kind: 'moved', cell: 'R3-D2', from: 'x', to: P })
    expect(EDITION_MOVED_SAYS).toBe('교재가 시험 수준에 더 맞게 새 판으로 바뀌었어요.')
    expect(html).toContain(`data-testid="week-task-edition" data-edition="moved">${EDITION_MOVED_SAYS}`)
    expect(html).toContain(`href="/csat/goal/lesson/${P}/${L(4)}"`)
  })
  it('하던 판을 끝까지(은행이 차례를 내줄 때)', () => {
    const html = render(outline, { kind: 'kept', cell: 'R3-D2', productId: P, next: null })
    expect(html).toContain(`data-edition="kept">${EDITION_KEPT_SAYS}`)
    expect(html).toContain(`href="/csat/goal/lesson/${P}/${L(4)}"`)
  })
  it('하던 판이 닫혀 차례가 없으면 준비 중 · 마친 꼭지 수는 그대로 · 열기 링크도 「이번 주 꼭지를 다 마쳤어요」 도 없다', () => {
    const html = render([], { kind: 'kept', cell: 'R3-D2', productId: P, next: null })
    expect(html).toContain(`data-edition="waiting">${EDITION_WAITING_SAYS}`)
    expect(html).toContain('(전체 8꼭지 중 3꼭지)')
    expect(html).not.toContain('/csat/goal/lesson/')
    expect(html).not.toContain('data-testid="week-task-done"')
  })
  it('알릴 것이 없으면 그 줄도 없다', () => {
    const lessons = { [P]: lessonRowsOf(outline, progress) }
    const html = renderScreen(GoalReachScreen as never, { initial: view, bank: { offers: { 'R3-D2': [offer] }, week: weekTasksOf(view.lines, view.progress, lessons), lessons } satisfies BankView })
    expect(html).not.toContain('week-task-edition')
  })
})
