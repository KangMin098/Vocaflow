// apps/web/src/lib/csat/map/v5/__tests__/compose.test.ts
// 화면 한 벌(입력 → 지도 → 격차 → 계획 → 점검 → 전망)의 완료 기준을 고정한다(S6 §3). 시각은 전부 주입.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { LearnerRecord, RecordItem } from '../cells'
import { composeGoalReach, type ComposeInput } from '../compose'
import type { PoolItem } from '../check'
import { marginCells, parseCell, type CellId, type Level, type TaskId } from '../definition'

const NOW = '2026-11-01T03:00:00.000Z'
const items = (cell: CellId, right: number, wrong: number, extra: Partial<RecordItem> = {}): RecordItem[] => {
  const p = parseCell(cell)!
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${cell}:${i}`, task: p.task as TaskId, level: p.level as Level, correct, mark: 'none', seenBefore: false, ...extra }))
}
const exam = (id: string, day: string, parts: RecordItem[][], extra: Partial<LearnerRecord> = {}): LearnerRecord => ({ id, kind: 'exam', takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T12:00:00.000Z`, marksAsked: true, items: parts.flat(), ...extra })
const base = (over: Partial<ComposeInput> = {}): ComposeInput => ({ asOf: NOW, goal: { targetGrade: 3, targetDate: '2026-12-27', weeklyMinutes: 300 }, records: [], scores: [], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, pool: [], solved: [], checks: [], ...over })
/** 3등급 여유 판에서 지정한 칸만 빼고 전부 안정 */
const sheet = (id: string, day: string, weak: [CellId, number, number][], extra: Partial<LearnerRecord> = {}) => exam(id, day, [...marginCells(3).filter((c) => !weak.some(([w]) => w === c)).map((c) => items(c, 4, 0)), ...weak.map(([c, r, w]) => items(c, r, w))], extra)
const pool = (cell: CellId, n: number): PoolItem[] => Array.from({ length: n }, (_, i) => ({ itemId: `P${cell}#${i}`, cell, examId: `E${String(i).padStart(2, '0')}`, no: 30 }))

describe('입력 단계', () => {
  it('목표가 없으면 목표부터 · 기록이 없으면 기록부터', () => {
    expect(composeGoalReach(base({ goal: null })).stage).toBe('need_goal')
    expect(composeGoalReach(base({ goal: { targetGrade: 3, targetDate: null, weeklyMinutes: 300 } })).stage).toBe('need_goal')
    expect(composeGoalReach(base()).stage).toBe('need_record')
  })
  it('응답지 1개 → 채울 칸 목록과 순서 · 지금 등급은 실제 시험 점수로만', () => {
    const rec = sheet('e1', '2026-10-13', [['R3-D2', 2, 2], ['R2-D2', 1, 3]])
    const v = composeGoalReach(base({ records: [rec], scores: [{ takenAt: rec.takenAt, total: 68, grade: null, source: 'sheet' }] }))
    expect(v.stage).toBe('ready')
    expect(v.current).toMatchObject({ grade: 4, score: 68, source: 'sheet' })
    expect(v.gap!.order.map((g) => g.cell)).toEqual(['R3-D2', 'R2-D2'])
    expect(v.lines.map((l) => l.cell)).toEqual(['R3-D2', 'R2-D2'])
    expect(v.alloc!.coverage).toBe(1)
    // 점수가 없으면 등급을 말하지 않는다(칸 상태로 추정하지 않는다)
    expect(composeGoalReach(base({ records: [rec] })).current.grade).toBeNull()
  })
  it('점수만 넣으면 지도는 비고 시작 점검이 배치된다', () => {
    const v = composeGoalReach(base({ scores: [{ takenAt: '2026-10-13T03:00:00.000Z', total: 62, grade: null, source: 'score_only' }], pool: marginCells(3).flatMap((c) => pool(c, 5)) }))
    expect(v.stage).toBe('start_check')
    expect(Object.keys(v.map.cells)).toEqual([])
    expect(v.current).toMatchObject({ grade: 4, source: 'score_only' })
    expect(v.dueChecks.length).toBeGreaterThan(0)
    expect(v.dueChecks.every((d) => d.kind === 'start' && marginCells(3).includes(d.cell) && d.items.length === 3)).toBe(true)
  })
})

describe('기록 규칙이 화면 한 벌에 그대로 걸린다', () => {
  it('지난 날짜의 응답지를 나중에 넣으면 지도 · 달라진 것이 실제 시점 순으로 다시 계산된다', () => {
    const june = sheet('june', '2026-06-04', [['R3-D2', 0, 4]])
    const oct = sheet('oct', '2026-10-13', [['R3-D2', 4, 0]])
    const before = composeGoalReach(base({ records: [june, oct] }))
    expect(before.map.cells['R3-D2']).toMatchObject({ n: 8, correct: 4, state: 'shaky' })
    // 9월 시험을 11월에 입력 — 입력 시각은 가장 늦지만 6월과 10월 사이에 들어간다
    const sept = sheet('sept', '2026-09-03', [['R3-D2', 1, 3]], { enteredAt: '2026-10-31T12:00:00.000Z' })
    const after = composeGoalReach(base({ records: [june, oct, sept] }))
    expect(after.map.cells['R3-D2']).toMatchObject({ n: 12, correct: 5, state: 'empty' })
    expect(after.gap!.order.map((g) => g.cell)).toContain('R3-D2')
    // 「달라진 것」 은 가장 최근 실제 시험(10월) 앞뒤 — 9월 기록이 끼어들어 「앞」 이 달라졌다
    expect(after.changes.since).toBe(oct.takenAt)
    // 넣기 전에는 10월 시험으로 「비어 있음(4문항 중 0) → 흔들림(8문항 중 4)」 이 달라진 것이었다
    expect(before.changes.cells.find((c) => c.cell === 'R3-D2')).toMatchObject({ before: 'empty', after: 'shaky', beforeCount: [0, 4], afterCount: [4, 8] })
    // 9월 기록이 끼어들자 10월 앞이 8문항 중 1, 뒤가 12문항 중 5 — 둘 다 비어 있음이라 「달라진 것」 에서 빠진다
    expect(after.changes.cells.find((c) => c.cell === 'R3-D2')).toBeUndefined()
  })
  it('찍음 표시 문항은 정답으로 세지 않고, 교재 정답과 풀어 본 문항은 칸 상태에 들어가지 않는다', () => {
    const rec = exam('e', '2026-10-13', [items('R4-D3', 3, 0, { mark: 'guess' }), items('R4-D3', 1, 0)])
    const book: LearnerRecord = { id: 'book', kind: 'textbook', takenAt: '2026-10-20T03:00:00.000Z', enteredAt: '2026-10-20T03:00:00.000Z', marksAsked: false, items: items('R4-D3', 20, 0) }
    const seen = exam('seen', '2026-10-21', [items('R4-D3', 10, 0, { seenBefore: true })], { kind: 'app' })
    const v = composeGoalReach(base({ goal: { targetGrade: 1, targetDate: '2026-12-27', weeklyMinutes: 300 }, records: [rec, book, seen] }))
    expect(v.map.cells['R4-D3']).toMatchObject({ n: 4, correct: 1, guessedCorrect: 3, state: 'empty' })
  })
})

describe('계획 · 점검 · 조정', () => {
  const rec = sheet('e1', '2026-10-13', [['R3-D2', 1, 3]])
  const score = [{ takenAt: rec.takenAt, total: 68, grade: null, source: 'sheet' as const }]
  it('학습자가 고른 것으로 계획이 만들어지고, 시간이 모자라면 비율과 선택지를 그대로 낸다', () => {
    const wide = sheet('e0', '2026-10-13', marginCells(3).map((c) => [c, 0, 4] as [CellId, number, number]))
    const v = composeGoalReach(base({ records: [wide], scores: score, goal: { targetGrade: 3, targetDate: '2026-11-15', weeklyMinutes: 40 }, choices: [{ cell: 'R3-D2', method: 'evidence_first', itemsPerWeek: 5 }] }))
    expect(v.lines.find((l) => l.cell === 'R3-D2')).toMatchObject({ method: 'evidence_first', itemsPerWeek: 5, source: 'learner' })
    expect(v.alloc!.coverage).toBeLessThan(1)
    expect(v.alloc!.unplaced.length).toBeGreaterThan(0)
    expect(v.outlook!.level).toBe('risk')
    expect(v.outlook!.levers).toEqual(expect.arrayContaining(['주간 시간 늘리기', '목표일 늦추기', '우선 칸 줄이기']))
  })
  it('이번 주에 풀 기출은 점검용 문항을 남겨 두고 준다', () => {
    const v = composeGoalReach(base({ records: [rec], scores: score, planAsOf: NOW, pool: pool('R3-D2', 10) }))
    const todo = v.todo.find((t) => t.cell === 'R3-D2')!
    expect(todo.items).toHaveLength(6) // 10문항 가운데 점검용 4문항을 남긴다
    const reserved = ['P R3-D2#9', 'P R3-D2#8'].map((s) => s.replace(' ', ''))
    expect(todo.items.some((i) => reserved.includes(i.itemId))).toBe(false)
  })
  it('2주 점검으로 칸 상태가 바뀌고, 안 채워진 칸에 다른 제안이 나오며, 전망이 규칙대로 바뀐다', () => {
    const planAsOf = '2026-10-18T03:00:00.000Z'
    const p = pool('R3-D2', 12)
    const first = composeGoalReach(base({ records: [rec], scores: score, planAsOf, pool: p }))
    const due = first.dueChecks.find((d) => d.cell === 'R3-D2')!
    expect(due).toMatchObject({ kind: 'biweekly', shortOfItems: false })
    expect(due.items).toHaveLength(4)
    const placed = { id: 1, kind: 'biweekly' as const, cell: 'R3-D2' as CellId, method: 'basic' as const, dueOn: '2026-11-01', items: due.items.map((i) => i.itemId), shortOfItems: false, createdAt: '2026-10-31T00:00:00.000Z', resolved: false }
    const answer = (n: number, correct: boolean): LearnerRecord => ({ id: `chk${n}`, kind: 'check', takenAt: '2026-10-31T05:00:00.000Z', enteredAt: '2026-10-31T05:00:00.000Z', marksAsked: false, items: [{ itemId: due.items[n].itemId, task: 'R3', level: 2, correct, mark: 'none', seenBefore: false }] })
    // 4문항 중 1개만 맞힘 → 5/8... 아니라 2/8 = 비어 있음 → 안 채워짐 + 제안
    const bad = composeGoalReach(base({ records: [rec, ...[0, 1, 2, 3].map((n) => answer(n, n === 0))], scores: score, planAsOf, pool: p, solved: placed.items, checks: [placed] }))
    const c = bad.checks[0]
    expect(c.result).toMatchObject({ outcome: 'not_filled', before: { state: 'empty', count: [1, 4] }, after: { state: 'empty', count: [2, 8] } })
    expect(c.result.proposals.map((x) => x.kind)).toEqual(expect.arrayContaining(['other_method', 'lower_level', 'keep_basic']))
    expect(bad.outlook!.level).toBe('caution')
    expect(bad.outlook!.reasons.join(' ')).toContain('최근 점검 1칸 중 0칸이 채워졌어요')
    // 4문항을 다 맞힘 → 5/8 = 흔들림(아직 안정 아님) → 여전히 채울 칸. 한 번 더 4/4 면 9/12 = 안정
    const good = composeGoalReach(base({ records: [rec, ...[0, 1, 2, 3].map((n) => answer(n, true)), exam('more', '2026-10-31', [items('R3-D2', 4, 0)], { kind: 'app', takenAt: '2026-10-31T06:00:00.000Z' })], scores: score, planAsOf, pool: p, solved: placed.items, checks: [placed] }))
    expect(good.checks[0].result).toMatchObject({ outcome: 'filled', after: { state: 'stable', count: [9, 12] } })
    expect(good.gap!.order.map((g) => g.cell)).not.toContain('R3-D2')
    expect(good.outlook!.level).toBe('on_track')
  })
  it('안 푼 기출이 모자라면 「확인할 새 문항 부족」 — 채워졌다고도 안 채워졌다고도 하지 않는다', () => {
    const v = composeGoalReach(base({ records: [rec], scores: score, planAsOf: '2026-10-18T03:00:00.000Z', pool: pool('R3-D2', 2) }))
    expect(v.dueChecks.find((d) => d.cell === 'R3-D2')).toMatchObject({ shortOfItems: true })
  })
})

describe('화면 문구', () => {
  it('판정 · 진단 확정 표현이 없다(정본 §2 의 말하는 방식)', () => {
    const root = path.resolve(__dirname, '../../../../..')
    const files = ['components/csat/goal/GoalReachScreen.tsx', 'lib/csat/map/v5/check.ts', 'lib/csat/map/v5/plan.ts']
    const banned = /진단 결과|판정했|판정 결과|원인은 |원인입니다|원인이에요|확정|때문에 틀렸|당신의 약점|취약점은/
    for (const f of files) {
      const text = fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n')
      expect(text.match(banned)?.[0] ?? null, f).toBeNull()
    }
  })
})
