// apps/web/src/lib/csat/map/v5/__tests__/flow.test.ts
// 격차 · 계획 · 점검 · 전망 — 설계서 §2③ ⑤ ⑦ ⑧ 의 규칙을 고정한다(시각은 주입).

import { describe, expect, it } from 'vitest'

import { cellMap, statusOf, type LearnerRecord, type RecordItem } from '../cells'
import { examAnchors, outlook, pickCheckItems, resolveCheck, type PoolItem } from '../check'
import { marginCells, parseCell, type CellId, type Level, type TaskId } from '../definition'
import { gapOf, startCheckCells, stepGrades } from '../gap'
import { allocate, BASELINE, methodsForCell, minutesPerWeekOf, planLines, weeklyProgress, weeksBetween } from '../plan'

const AS_OF = '2026-11-01T00:00:00.000Z'
const items = (cell: CellId, right: number, wrong: number): RecordItem[] => {
  const p = parseCell(cell)!
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean) => ({ itemId: null, task: p.task as TaskId, level: p.level as Level, correct, mark: 'none', seenBefore: false }))
}
const exam = (id: string, day: string, parts: RecordItem[][]): LearnerRecord => ({ id, kind: 'exam', takenAt: `${day}T09:00:00.000Z`, enteredAt: `${day}T21:00:00.000Z`, marksAsked: true, items: parts.flat() })
/** 주어진 칸은 전부 맞히고(안정) 나머지 지정 칸은 지정한 대로 */
const mapWith = (stable: CellId[], other: [CellId, number, number][]) => cellMap([exam('e', '2026-10-13', [...stable.map((c) => items(c, 5, 0)), ...other.map(([c, r, w]) => items(c, r, w))])], AS_OF)

describe('격차', () => {
  it('여유 판 − 안정 칸 = 채울 칸 · 배점이 큰 과제 먼저 · 절반 넘게 맞히는 칸 먼저', () => {
    const margin3 = marginCells(3)
    const need: CellId[] = ['R2-D2', 'R3-D2', 'V2-D2']
    const map = mapWith(margin3.filter((c) => !need.includes(c)), [['R3-D2', 2, 2], ['R2-D2', 1, 3], ['V2-D2', 3, 1]])
    const gap = gapOf(map, 3, 4)
    expect(gap.steps).toHaveLength(1)
    // 약한 칸 R3(12.2점)이 R2(11.0점)보다 먼저. V2-D2 는 3/4 = 안정(문항 적음) — 빠지지 않고 「확인할 칸」 으로 뒤에(v5-canon-1.14 · S-6 · S-7)
    expect(gap.order.map((g) => g.cell)).toEqual(['R3-D2', 'R2-D2', 'V2-D2'])
    expect(gap.order.map((g) => g.kind)).toEqual(['weak', 'weak', 'confirm'])
    expect(gap.order[0]).toMatchObject({ overHalf: true, pointsPerExam: 12.2 })
    expect(gap.order[2].status).toMatchObject({ state: 'stable_few', n: 4, correct: 3 })
    expect(gap.steps[0]).toMatchObject({ marginTotal: margin3.length, marginStable: margin3.length - 3 })
  })
  it('S-6 — 약한 칸이 먼저 · 확인할 칸(자료 부족 · 안정(문항 적음))은 배점이 커도 뒤 · 채울 칸에서 빠지지 않는다', () => {
    const margin3 = marginCells(3)
    const need: CellId[] = ['R2-D2', 'R3-D2', 'V2-D2']
    // R3-D2(배점 가장 큼)는 2문항 = 자료 부족 · V2-D2 는 1/4 = 비어 있음 · R2-D2 는 4/4 = 안정(문항 적음)
    const map = mapWith(margin3.filter((c) => !need.includes(c)), [['R3-D2', 2, 0], ['V2-D2', 1, 3], ['R2-D2', 4, 0]])
    const gap = gapOf(map, 3, null)
    expect(gap.order.map((g) => [g.cell, g.kind, g.status.state])).toEqual([['V2-D2', 'weak', 'empty'], ['R3-D2', 'confirm', 'insufficient'], ['R2-D2', 'confirm', 'stable_few']])
  })
  it('두 등급 이상 차이는 한 등급씩 단계 목표 · 앞 단계의 칸은 뒤 단계에 다시 나오지 않는다', () => {
    expect(stepGrades(5, 2)).toEqual([4, 3, 2])
    expect(stepGrades(null, 3)).toEqual([3])
    expect(stepGrades(2, 3)).toEqual([3])
    const gap = gapOf(cellMap([], AS_OF), 2, 5)
    expect(gap.steps.map((s) => s.grade)).toEqual([4, 3, 2])
    const all = gap.order.map((g) => g.cell)
    expect(new Set(all).size).toBe(all.length)
    expect(gap.steps[0].toFill.every((g) => marginCells(4).includes(g.cell))).toBe(true)
    expect(gap.minimumMet).toBe(false)
  })
  it('기록이 없으면 여유 판 전체가 채울 칸(자료 부족 0문항) · 지금 등급은 추정하지 않는다', () => {
    const gap = gapOf(cellMap([], AS_OF), 3, null)
    expect(gap.currentGrade).toBeNull()
    expect(gap.order).toHaveLength(marginCells(3).length)
    expect(gap.order.every((g) => g.status.state === 'insufficient' && g.status.n === 0)).toBe(true)
  })
  it('점수만 넣은 학습자의 시작 점검 — 현재 등급과 목표 사이의 칸부터', () => {
    const cells = startCheckCells(4, 3, 6)
    expect(cells).toHaveLength(6)
    expect(cells.every((c) => marginCells(3).includes(c))).toBe(true)
    expect(startCheckCells(5, 3, 4).every((c) => marginCells(4).includes(c))).toBe(true)
  })
})

describe('계획', () => {
  const gap = gapOf(cellMap([], AS_OF), 3, 4)
  it('운영 기준량에서 시작하고 학습자가 고른 것이 덮는다 · 잘못된 선택은 무시', () => {
    const base = planLines(gap.order)
    expect(base.every((l) => l.source === 'baseline' && l.method === 'basic' && l.itemsPerWeek === BASELINE.itemsPerWeek && l.included)).toBe(true)
    const first = base[0].cell, second = base[1].cell
    const chosen = planLines(gap.order, [{ cell: first, method: 'timed_set', itemsPerWeek: 5 }, { cell: second, included: false }, { cell: base[2].cell, method: 'nope' as never, itemsPerWeek: 999 }])
    expect(chosen.find((l) => l.cell === first)).toMatchObject({ method: 'timed_set', itemsPerWeek: 5, source: 'learner' })
    expect(chosen.find((l) => l.cell === second)).toMatchObject({ included: false, source: 'learner' })
    expect(chosen.find((l) => l.cell === base[2].cell)).toMatchObject({ method: 'basic', itemsPerWeek: BASELINE.itemsPerWeek, source: 'baseline' })
    expect(methodsForCell('R4-D1').some((m) => m.id === 'lower_level')).toBe(false)
    expect(methodsForCell('L2-D2').some((m) => m.id === 'evidence_first')).toBe(false)
  })
  it('순서를 당길 수 있다', () => {
    const base = planLines(gap.order)
    const last = base[base.length - 1].cell
    expect(planLines(gap.order, [{ cell: last, priority: 0 }])[0].cell).toBe(last)
  })
  it('목표일에서 거꾸로 주차 배분 · 한 칸은 2주 · 끝난 주에 점검', () => {
    const lines = planLines(gap.order).slice(0, 3)
    // 한 주에 한 칸만 들어가는 시간(가장 큰 칸 기준 — 듣기와 독해는 문항당 시간이 다르다)
    const need = Math.max(...lines.map(minutesPerWeekOf))
    const alloc = allocate(lines, { targetDate: '2026-12-27', weeklyMinutes: need, dailyBasics: false }, AS_OF, true)
    expect(weeksBetween(AS_OF, '2026-12-27')).toBe(8)
    expect(alloc.coverage).toBe(1)
    expect(alloc.weeks[0]).toMatchObject({ week: 1, startsOn: '2026-11-01' })
    expect(alloc.weeks[0].cells[0]).toBe(lines[0].cell)
    expect(alloc.weeks[0].minutes).toBeLessThanOrEqual(need)
    // 한 칸은 2주 동안 이어지고, 끝난 주에 점검이 걸린다
    expect(alloc.weeks[1].cells).toContain(lines[0].cell)
    expect(alloc.weeks[1].checkDue).toContain(lines[0].cell)
    expect(alloc.weeks.flatMap((w) => w.checkDue).sort()).toEqual(lines.map((l) => l.cell).sort())
    expect(alloc.options).toMatchObject({ needWeeklyMinutes: null, needWeeks: null, dropCells: [] })
  })
  it('시간이 모자라면 숨기지 않는다 — 배분된 비율과 선택지', () => {
    const lines = planLines(gap.order)
    const need = Math.max(...lines.map(minutesPerWeekOf))
    const alloc = allocate(lines, { targetDate: '2026-11-29', weeklyMinutes: need, dailyBasics: false }, AS_OF, true)
    expect(alloc.weeksAvailable).toBe(4)
    expect(alloc.placed.length).toBeGreaterThanOrEqual(2)
    expect(alloc.placed.length).toBeLessThan(lines.length)
    expect(alloc.coverage).toBeCloseTo(alloc.placed.length / lines.length)
    expect(alloc.unplaced).toHaveLength(lines.length - alloc.placed.length)
    expect(alloc.options.needWeeklyMinutes).toBeGreaterThan(need)
    expect(alloc.options.needWeeks).toBeGreaterThan(4)
    expect(alloc.options.canLowerTarget).toBe(true)
    // 「기초를 매일 조금씩」 을 고르면 그만큼 주간 시간이 빠진다
    const withBasics = allocate(lines, { targetDate: '2026-11-29', weeklyMinutes: need, dailyBasics: true }, AS_OF, true)
    expect(withBasics.basicsMinutes).toBe(BASELINE.dailyBasicsMinutes * 7)
    expect(withBasics.placed.length).toBeLessThan(alloc.placed.length)
  })
  it('주간 진행 — 그 주에 진행 중인 칸의 계획 대비 한 양', () => {
    const lines = planLines(gap.order).slice(0, 2)
    const alloc = allocate(lines, { targetDate: '2026-12-27', weeklyMinutes: 600, dailyBasics: false }, AS_OF, true)
    const p = weeklyProgress(lines, alloc, 1, { [lines[0].cell]: 4, [lines[1].cell]: 20 })
    expect(p).toMatchObject({ planned: 16, done: 12, rate: 0.75 })
  })
})

describe('2주 점검 · 조정', () => {
  const pool: PoolItem[] = ['2025', '2024', 'M2509', 'M2409', '2023'].map((examId, i) => ({ itemId: `${examId}#31`, cell: 'R4-D3', examId, no: 31 + i }))
  it('안 푼 기출만 고른다 · 모자라면 「확인할 새 문항 부족」', () => {
    const picked = pickCheckItems('R4-D3', pool, new Set(['M2509#31']))
    expect(picked.items.map((p) => p.itemId)).toEqual(['M2409#31', '2025#31', '2024#31', '2023#31'])
    expect(picked.shortOfItems).toBe(false)
    expect(pickCheckItems('R4-D3', pool, new Set(pool.slice(0, 3).map((p) => p.itemId)))).toMatchObject({ shortOfItems: true })
    expect(pickCheckItems('R2-D3', pool, new Set()).items).toEqual([])
  })
  const st = (right: number, wrong: number) => statusOf(cellMap([exam('x', '2026-10-20', [items('R4-D3', right, wrong)])], AS_OF), 'R4-D3')
  it('채워졌으면 다음 칸으로 · 안 채워졌으면 다른 방법과 난도 낮추기를 제안(고르는 것은 학습자)', () => {
    const filled = resolveCheck({ cell: 'R4-D3', before: st(1, 3), after: st(4, 1), planned: 4, answered: 4, shortOfItems: false, method: 'basic', methodHistory: ['basic'] })
    expect(filled).toMatchObject({ outcome: 'filled', proposals: [] })
    const not = resolveCheck({ cell: 'R4-D3', before: st(1, 3), after: st(3, 5), planned: 4, answered: 4, shortOfItems: false, method: 'basic', methodHistory: ['basic'] })
    expect(not.outcome).toBe('not_filled')
    expect(not.message).toBe('8문항 중 3개 맞힘 — 아직 안정이 아니에요. 같은 방법으로 더 할지, 바꿀지 아래에서 골라요')
    expect(not.message).not.toMatch(/이 방법으로는/) // 3~4문항의 결과를 방법 탓으로 돌려 말하지 않는다(문구 결정 1-2)
    expect(not.proposals.map((p) => p.kind)).toEqual(['other_method', 'other_method', 'lower_level', 'keep_basic'])
    expect(not.proposals.find((p) => p.kind === 'lower_level')).toMatchObject({ cell: 'R4-D2' })
  })
  it('같은 방법을 두 번 이어 썼으면 그 방법은 맨 뒤에 남는다(없애지 않는다)', () => {
    const twice = resolveCheck({ cell: 'R4-D3', before: st(1, 3), after: st(3, 5), planned: 4, answered: 4, shortOfItems: false, method: 'basic', methodHistory: ['basic', 'basic'] })
    expect(twice.proposals.at(-1)).toMatchObject({ kind: 'keep_basic', label: '같은 방법으로 한 번 더(두 번 해 봤어요)' })
  })
  it('문항이 모자라거나 다 안 풀었으면 채워졌다고도 안 채워졌다고도 하지 않는다', () => {
    expect(resolveCheck({ cell: 'R4-D3', before: st(1, 3), after: st(1, 3), planned: 2, answered: 2, shortOfItems: true, method: 'basic', methodHistory: [] }).outcome).toBe('short_of_items')
    expect(resolveCheck({ cell: 'R4-D3', before: st(1, 3), after: st(2, 3), planned: 4, answered: 1, shortOfItems: false, method: 'basic', methodHistory: [] }).outcome).toBe('pending')
  })
})

describe('도달 전망(규칙 · 점수 예측 아님)', () => {
  const gap = gapOf(cellMap([], AS_OF), 3, 4)
  const lines = planLines(gap.order)
  const fits = allocate(lines.slice(0, 2), { targetDate: '2026-12-27', weeklyMinutes: 600, dailyBasics: false }, AS_OF, true)
  const tight = allocate(lines, { targetDate: '2026-11-15', weeklyMinutes: Math.max(...lines.map(minutesPerWeekOf)), dailyBasics: false }, AS_OF, true)
  it('순조 → 주의 → 위험이 규칙대로 바뀌고 이유와 바꿀 수 있는 것이 붙는다', () => {
    expect(outlook({ alloc: fits, remainingCells: 2, recentProgressRate: 0.9, recentChecks: { filled: 1, resolved: 1 } }).level).toBe('on_track')
    const caution = outlook({ alloc: fits, remainingCells: 2, recentProgressRate: 0.5, recentChecks: { filled: 0, resolved: 0 } })
    expect(caution).toMatchObject({ level: 'caution' })
    expect(caution.levers).toContain('분량 줄이기')
    expect(outlook({ alloc: fits, remainingCells: 2, recentProgressRate: null, recentChecks: { filled: 0, resolved: 2 } })).toMatchObject({ level: 'caution', levers: ['방법 바꾸기', '난도 낮추기'] })
    const risk = outlook({ alloc: tight, remainingCells: lines.length, recentProgressRate: 0.9, recentChecks: { filled: 0, resolved: 0 } })
    expect(risk.level).toBe('risk')
    expect(risk.reasons[0]).toMatch(/계획한 칸의 [0-9]+%까지 배분돼요/)
    expect(risk.levers).toEqual(expect.arrayContaining(['주간 시간 늘리기', '목표일 늦추기', '계획에 넣은 칸 줄이기', '목표 등급 바꾸기']))
    expect(outlook({ alloc: fits, remainingCells: 2, recentProgressRate: 0.1, recentChecks: { filled: 0, resolved: 0 } }).level).toBe('risk')
    expect(outlook({ alloc: fits, remainingCells: 0, recentProgressRate: null, recentChecks: { filled: 0, resolved: 0 } }).reasons[0]).toContain('실제 시험 점수로 확인')
  })
  it('실제 시험 일정은 달 단위 기준점으로만 놓는다(날짜를 지어내지 않는다)', () => {
    expect(examAnchors('2026-11-15T00:00:00.000Z', '2027-06-30')).toEqual([{ month: '2026-11', label: '수능' }, { month: '2027-03', label: '3월 학력평가' }, { month: '2027-06', label: '6월 모의평가' }])
  })
})
