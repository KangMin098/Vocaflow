// apps/web/src/components/csat/goal/v2/__tests__/fixture.ts
import type { GoalReachView } from '@/lib/csat/map/v5/compose'

const st = (cell: string, n: number, correct: number, state: string) => ({ cell, task: cell.split('-')[0], level: Number(cell.slice(-1)), n, correct, rate: n ? correct / n : null, state, guessed: 0, guessedCorrect: 0, timedOut: 0, marksUnknown: 0, records: 1 })
export const viewOf = (over: Record<string, unknown> = {}): GoalReachView => ({
  basis: 'kice3', stage: 'ready',
  map: { asOf: '2026-11-20', window: { rule: 'exams', from: null, records: 2, history: 0 }, cells: {
    'R3-D2': st('R3-D2', 6, 2, 'empty'), 'R2-D3': st('R2-D3', 2, 1, 'insufficient'), 'R5-D1': st('R5-D1', 8, 8, 'stable') } },
  gap: { order: [{ cell: 'R3-D2' }, { cell: 'R2-D3' }] },
  guidance: [{ cell: 'R3-D2', facts: ['같은 유형을 두 번 틀렸어요'], lacking: false, accumulate: '응답지를 더 넣어요', basicMethod: '', textbook: 'preparing',
    itemExplanations: [{ itemRef: 'item-1', dxSession: 'dx-1', no: 31, says: [] }] }],
  lines: [{ cell: 'R3-D2', closed: false, itemsPerWeek: 8, product: { id: 'p1', title: '빈칸 연습 1', lessonsPerWeek: 4 } }, { cell: 'R2-D3', closed: false, itemsPerWeek: 6 }],
  alloc: { weeks: [{ week: 1, startsOn: '2026-11-09', cells: ['R3-D2'], minutes: 60, checkDue: [] }, { week: 2, startsOn: '2026-11-16', cells: ['R3-D2', 'R2-D3'], minutes: 90, checkDue: [] }, { week: 3, startsOn: '2026-11-23', cells: ['R2-D3'], minutes: 40, checkDue: [] }] },
  progress: { week: 2, cells: [], planned: 2, done: 0, rate: null },
  planFrozen: true,
  ...over,
}) as unknown as GoalReachView
