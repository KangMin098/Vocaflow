// apps/web/src/lib/csat/map/v5/__tests__/plan-freeze.test.ts
// 계획은 주 단위로 굳는다(S8 §0-2 · 완료 기준 3). 시각은 전부 주입.
//   · 주가 바뀌거나 응답지를 넣어도 학습자가 고르기 전에는 계획 줄 · 주차가 바뀌지 않는다
//   · 지난 주의 줄과 「한 것 표시」 는 그 주의 기록으로 남는다(진행률 · 전망은 굳은 줄 기준)
//   · 채울 칸이 바뀌면 알리기만 한다 — 고친다고 고르면 이번 주부터 다시 배분한다

import { describe, expect, it } from 'vitest'

import type { LearnerRecord, RecordItem } from '../cells'
import { composeGoalReach, frozenPlanOf, type ComposeInput, type FrozenPlan, type GoalReachView } from '../compose'
import { marginCells, parseCell, type CellId, type Level, type TaskId } from '../definition'

const items = (cell: CellId, right: number, wrong: number, tag = ''): RecordItem[] => {
  const p = parseCell(cell)!
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${tag}${cell}#${20 + i}`, task: p.task as TaskId, level: p.level as Level, correct, mark: 'none', seenBefore: false }))
}
const exam = (id: string, day: string, parts: RecordItem[][]): LearnerRecord => ({ id, kind: 'exam', takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T12:00:00.000Z`, marksAsked: true, items: parts.flat() })
/** 3등급 여유 판에서 지정한 칸만 빼고 전부 5문항 중 5(1.14 — 안정은 5문항 이상) */
const sheet = (id: string, day: string, weak: [CellId, number, number][]) => exam(id, day, [...marginCells(3).filter((c) => !weak.some(([w]) => w === c)).map((c) => items(c, 5, 0, id)), ...weak.map(([c, r, w]) => items(c, r, w, id))])
const at = (day: string) => `${day}T03:00:00.000Z`
const base = (over: Partial<ComposeInput> = {}): ComposeInput => ({ asOf: at('2026-10-15'), goal: { targetGrade: 3, targetDate: '2026-12-27', weeklyMinutes: 300, versionId: 1 }, records: [], scores: [], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: [], takenExamIds: [], done: [], decided: [], ...over })
/** 저장 — 서버가 하는 것과 같다: 그 시점의 줄과 주차를 그대로 굳힌다 */
const freeze = (v: GoalReachView, savedAt: string, goalVersionId = 1): FrozenPlan => ({ savedAt, goalVersionId, lines: v.lines, alloc: v.alloc! })
const weekCells = (v: GoalReachView) => v.alloc!.weeks.filter((w) => w.cells.length > 0).map((w) => [w.week, w.cells, w.checkDue])

// 1주차 10-15 · 2주차 10-22 · 3주차 10-29 · 4주차 11-05 · 5주차 11-12
const PLAN_AT = at('2026-10-15')
const first = sheet('e1', '2026-10-13', [['R3-D2', 1, 3], ['R2-D2', 1, 3]])
const saved = freeze(composeGoalReach(base({ records: [first] })), PLAN_AT)
// 10-20 에 넣은 응답지: R3-D2 를 다 맞히고(누적 12문항 중 9 = 안정) V2-D2 를 다 틀린다(누적 8문항 중 4 = 흔들림 → 새 채울 칸)
const second = exam('e2', '2026-10-20', [items('R3-D2', 8, 0, 'e2'), items('V2-D2', 0, 4, 'e2')])
const planned = (over: Partial<ComposeInput> = {}) => base({ planAsOf: PLAN_AT, frozen: saved, ...over })

describe('저장한 계획은 굳는다', () => {
  it('처음 저장한 계획 — 채울 칸 두 줄이 1 · 2주차에 놓인다', () => {
    expect(saved.lines.map((l) => l.cell)).toEqual(['R3-D2', 'R2-D2'])
    expect(saved.alloc.weeks.slice(0, 2).map((w) => [w.week, w.cells, w.checkDue])).toEqual([[1, ['R3-D2', 'R2-D2'], []], [2, ['R3-D2', 'R2-D2'], ['R3-D2', 'R2-D2']]])
  })
  it('응답지를 넣어 채울 칸이 바뀌어도 학습자가 고르기 전에는 계획 줄 · 주차가 그대로다', () => {
    const v = composeGoalReach(planned({ asOf: at('2026-10-24'), records: [first, second] }))
    expect(v.gap!.order.map((g) => g.cell)).toEqual(['R2-D2', 'V2-D2']) // 채울 칸은 바뀌었다
    expect(v.planFrozen).toBe(true)
    expect(v.lines.map((l) => l.cell)).toEqual(['R3-D2', 'R2-D2']) // 계획 줄은 그대로
    expect(v.alloc!.weeks).toEqual(saved.alloc.weeks)
    expect(v.progress).toMatchObject({ week: 2, cells: [{ cell: 'R3-D2', done: false }, { cell: 'R2-D2', done: false }] })
    // 알리기만 한다
    expect(v.planChange).toMatchObject({ added: ['V2-D2'], removed: ['R3-D2'], goalChanged: false })
    // 굳히지 않았다면 줄이 바뀌었을 것이다(앞 판의 동작 — 지금은 저장 전에만 이렇게 계산한다)
    expect(composeGoalReach(base({ asOf: at('2026-10-24'), records: [first, second] })).lines.map((l) => l.cell)).toEqual(['R2-D2', 'V2-D2'])
  })
  it('주가 바뀌어도 계획 줄 · 주차가 그대로다 · 채울 칸이 같으면 묻지 않는다', () => {
    for (const day of ['2026-10-16', '2026-10-23', '2026-10-30', '2026-11-13']) {
      const v = composeGoalReach(planned({ asOf: at(day), records: [first], decided: [{ cell: 'R3-D2', dueOn: '2026-10-29' }, { cell: 'R2-D2', dueOn: '2026-10-29' }] }))
      expect(v.lines.map((l) => l.cell), day).toEqual(['R3-D2', 'R2-D2'])
      expect(v.alloc!.weeks, day).toEqual(saved.alloc.weeks)
    }
    expect(composeGoalReach(planned({ asOf: at('2026-10-23'), records: [first] })).planChange).toBeNull()
  })
  it('지난 주의 진행률이 유지된다 — 응답지를 넣어도 지난주 줄과 한 것 표시가 그 주의 기록으로 남는다', () => {
    const done = [{ cell: 'R3-D2' as CellId, week: 1, done: true }, { cell: 'R2-D2' as CellId, week: 1, done: true }]
    const before = composeGoalReach(planned({ asOf: at('2026-10-24'), records: [first], done }))
    const after = composeGoalReach(planned({ asOf: at('2026-10-24'), records: [first, second], done }))
    expect(before.outlook!.level).toBe('on_track')
    expect(after.outlook!.level).toBe('on_track') // 지난주 2칸 중 2칸 — 채울 칸이 바뀌어도 그대로
    expect(after.alloc!.weeks[0]).toEqual(before.alloc!.weeks[0])
    // 한 것 표시가 없는 지난주는 응답지를 넣어도 「한 것」 이 되지 않는다(줄이 사라져 진행률이 지워지지 않는다)
    expect(composeGoalReach(planned({ asOf: at('2026-10-24'), records: [first, second] })).outlook!.reasons.join(' ')).toContain('지난주 계획한 칸의 0%를 마쳤어요')
  })
})

describe('채울 칸이 바뀌었어요 — 학습자가 고를 때만 다시 만든다', () => {
  const now = at('2026-10-24') // 2주차
  it('「바뀐 칸에 맞춰 고치기」 — 지난 주는 그대로 두고 이번 주부터 다시 배분한다 · 진행 중인 칸은 남은 주만 잇는다', () => {
    const v = composeGoalReach(planned({ asOf: now, records: [first, second], draft: { mode: 'rebuild' } }))
    expect(v.lines.filter((l) => !l.closed).map((l) => l.cell)).toEqual(['R2-D2', 'V2-D2'])
    expect(v.lines.find((l) => l.cell === 'R3-D2')).toMatchObject({ closed: true }) // 안정이 된 칸은 지난 주의 기록으로만 남는다
    expect(v.alloc!.weeks[0]).toEqual(saved.alloc.weeks[0]) // 지난 1주차는 굳은 그대로
    expect(weekCells(v)).toEqual([[1, ['R3-D2', 'R2-D2'], []], [2, ['R2-D2', 'V2-D2'], ['R2-D2']], [3, ['V2-D2'], ['V2-D2']]])
    // 고친 판이 다시 굳는다 — 3주차에 봐도 같고, 점검은 주기가 시작된 주와 「계획한 날 다음 날」 가운데 늦은 쪽부터 센다(v5-canon-1.12 · 계획한 날 10-15 → 10-16)
    const next = freeze(v, now)
    const later = composeGoalReach(planned({ asOf: at('2026-10-31'), records: [first, second], frozen: next }))
    expect(weekCells(later)).toEqual(weekCells(v))
    expect(later.planChange).toBeNull()
    expect(later.checkpoints.map((c) => [c.cell, c.since.slice(0, 10), c.dueOn])).toEqual([['R2-D2', '2026-10-16', '2026-10-29']])
  })
  it('방법 · 분량만 고치면 굳은 줄의 칸은 바뀌지 않는다(새 채울 칸을 몰래 넣지 않는다)', () => {
    const v = composeGoalReach(planned({ asOf: now, records: [first, second], choices: [{ cell: 'R2-D2', itemsPerWeek: 5 }], draft: { mode: 'edit' } }))
    expect(v.lines.filter((l) => !l.closed).map((l) => l.cell)).toEqual(['R3-D2', 'R2-D2'])
    expect(v.lines.find((l) => l.cell === 'R2-D2')).toMatchObject({ itemsPerWeek: 5 })
    expect(weekCells(v)).toEqual([[1, ['R3-D2', 'R2-D2'], []], [2, ['R3-D2', 'R2-D2'], ['R3-D2', 'R2-D2']]])
    // 방법을 바꾼 칸은 이번 주부터 새 주기다
    const m = composeGoalReach(planned({ asOf: now, records: [first, second], choices: [{ cell: 'R2-D2', method: 'timed_set' }], draft: { mode: 'edit' } }))
    expect(weekCells(m)).toEqual([[1, ['R3-D2', 'R2-D2'], []], [2, ['R3-D2', 'R2-D2'], ['R3-D2']], [3, ['R2-D2'], ['R2-D2']]])
  })
  it('「지금 계획 그대로」 — 같은 주 · 같은 채울 칸으로는 다시 묻지 않고, 주가 바뀌면 다시 묻는다', () => {
    const v = composeGoalReach(planned({ asOf: now, records: [first, second] }))
    const kept = [v.planChange!.key]
    expect(composeGoalReach(planned({ asOf: now, records: [first, second], kept })).planChange).toBeNull()
    expect(composeGoalReach(planned({ asOf: now, records: [first, second], kept })).lines.map((l) => l.cell)).toEqual(['R3-D2', 'R2-D2'])
    const nextWeek = composeGoalReach(planned({ asOf: at('2026-10-30'), records: [first, second], kept, decided: [{ cell: 'R3-D2', dueOn: '2026-10-29' }, { cell: 'R2-D2', dueOn: '2026-10-29' }] }))
    expect(nextWeek.planChange).toMatchObject({ added: ['R2-D2', 'V2-D2'], removed: [] }) // 주기가 끝난 칸도 아직 채울 칸이면 계획에 없는 칸이다
  })
  it('목표를 바꾸면 알린다(계획은 그대로)', () => {
    const v = composeGoalReach(planned({ asOf: now, records: [first], goal: { targetGrade: 3, targetDate: '2026-12-27', weeklyMinutes: 120, versionId: 2 } }))
    expect(v.planChange).toMatchObject({ added: [], removed: [], goalChanged: true })
    expect(v.alloc!.weeks).toEqual(saved.alloc.weeks)
  })
  it('2주 점검 뒤 한 주기를 더 하기로 고른 칸은 이번 주부터 새 주기 — 앞 주기와 섞어 세지 않는다', () => {
    const third = at('2026-10-31') // 3주차
    const v = composeGoalReach(planned({ asOf: third, records: [first], choices: [{ cell: 'R3-D2', method: 'evidence_first' }], draft: { mode: 'edit', again: ['R3-D2'] } }))
    expect(weekCells(v)).toEqual([[1, ['R3-D2', 'R2-D2'], []], [2, ['R3-D2', 'R2-D2'], ['R3-D2', 'R2-D2']], [3, ['R3-D2'], []], [4, ['R3-D2'], ['R3-D2']]])
    const later = composeGoalReach(planned({ asOf: at('2026-11-13'), records: [first], frozen: freeze(v, third), decided: [{ cell: 'R3-D2', dueOn: '2026-10-29' }, { cell: 'R2-D2', dueOn: '2026-10-29' }] }))
    expect(later.checkpoints.map((c) => [c.cell, c.since.slice(0, 10), c.dueOn, c.method])).toEqual([['R3-D2', '2026-10-29', '2026-11-12', 'evidence_first']])
  })
})

describe('저장한 계획을 읽는다', () => {
  it('저장한 모양(jsonb)을 그대로 굳은 계획으로 읽는다 · 어긋난 값은 버린다', () => {
    const row = JSON.parse(JSON.stringify({ lines: saved.lines, allocation: { ...saved.alloc, dailyBasics: false, methodHistory: {}, savedAt: PLAN_AT } }))
    expect(frozenPlanOf({ ...row, goalVersionId: 1, savedAt: PLAN_AT })).toEqual(saved)
    const odd = frozenPlanOf({ lines: [{ cell: 'ZZ-D9' }, { cell: 'R3-D2', method: 'nope' }], allocation: { weeks: [{ week: 1, startsOn: '2026-10-15', cells: ['R3-D2', 'bad'], checkDue: 'x' }, { week: 'a' }] }, goalVersionId: null, savedAt: PLAN_AT })
    expect(odd.lines).toEqual([{ cell: 'R3-D2', method: 'basic', material: 'past_items', itemsPerWeek: 8, weeks: 2, check: 'biweekly', source: 'baseline', included: true }])
    expect(odd.alloc.weeks).toEqual([{ week: 1, startsOn: '2026-10-15', cells: ['R3-D2'], minutes: 0, checkDue: [] }])
  })
})
