// apps/web/src/lib/csat/map/v5/__tests__/compose.test.ts
// 화면 한 벌(입력 → 지도 → 격차 → 안내 → 계획 → 점검 → 전망)의 완료 기준을 고정한다(S6 §3 · S7 §2). 시각은 전부 주입.
// 「학습지도는 결과 입력만」(설계서 §0-보): 문항을 내지 않는다 · 응답지 외의 기록은 칸 상태를 바꾸지 않는다.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import type { LearnerRecord, RecordItem, RecordKind } from '../cells'
import { cellMap } from '../cells'
import { composeGoalReach, type ComposeInput } from '../compose'
import { marginCells, parseCell, type CellId, type Level, type TaskId } from '../definition'
import { countsTowardCells, examKind, examYear, guidanceFor, judgeCheckpoint, recommendExams, wrongItemsOf, type ExamInfo } from '../input-only'
import { goalNow } from '../server-clock'

const NOW = '2026-11-01T03:00:00.000Z'
const items = (cell: CellId, right: number, wrong: number, extra: Partial<RecordItem> = {}, tag = ''): RecordItem[] => {
  const p = parseCell(cell)!
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${tag}${cell}#${20 + i}`, task: p.task as TaskId, level: p.level as Level, correct, mark: 'none', seenBefore: false, ...extra }))
}
const exam = (id: string, day: string, parts: RecordItem[][], extra: Partial<LearnerRecord> = {}): LearnerRecord => ({ id, kind: 'exam', takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T12:00:00.000Z`, marksAsked: true, items: parts.flat(), ...extra })
const base = (over: Partial<ComposeInput> = {}): ComposeInput => ({ asOf: NOW, goal: { targetGrade: 3, targetDate: '2026-12-27', weeklyMinutes: 300 }, records: [], scores: [], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: [], takenExamIds: [], done: [], decided: [], ...over })
/** 3등급 여유 판에서 지정한 칸만 빼고 전부 안정 */
const sheet = (id: string, day: string, weak: [CellId, number, number][], extra: Partial<LearnerRecord> = {}) => exam(id, day, [...marginCells(3).filter((c) => !weak.some(([w]) => w === c)).map((c) => items(c, 5, 0, {}, id)), ...weak.map(([c, r, w]) => items(c, r, w, {}, id))], extra)
const EXAMS: ExamInfo[] = [
  { id: '2026', label: '2026학년도 수능', cells: { 'R3-D2': 2, 'R2-D2': 1 } },
  { id: 'M2609', label: '2026학년도 9월 모의평가', cells: { 'R3-D2': 3 } },
  { id: '2025', label: '2025학년도 수능', cells: { 'R3-D2': 1 } },
  { id: 'H2610G3', label: '2026학년도 10월 고3 학력평가', cells: { 'R3-D2': 3, 'R2-D2': 2 } },
  { id: 'H2609G2', label: '2026학년도 9월 고2 학력평가', cells: { 'R3-D2': 5 } },
  { id: 'H2609G1', label: '2026학년도 9월 고1 학력평가', cells: { 'R3-D2': 5 } },
]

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
    expect(composeGoalReach(base({ records: [rec] })).current.grade).toBeNull()
  })
  it('점수만 넣으면 지도는 비어 있고 「기출 한 회를 풀고 응답지를」 + 회차 추천이 나온다(문항은 주지 않는다)', () => {
    const v = composeGoalReach(base({ scores: [{ takenAt: '2026-10-13T03:00:00.000Z', total: 62, grade: null, source: 'score_only' }], exams: EXAMS }))
    expect(v.stage).toBe('need_sheet')
    expect(Object.keys(v.map.cells)).toEqual([])
    expect(v.current).toMatchObject({ grade: 4, source: 'score_only' })
    // 수능 · 모의평가가 고3 학력평가보다 먼저, 같은 학년도 · 같은 문항 수면 회차 id 로 가른다(결정적)
    expect(v.recommend.map((r) => r.examId)).toEqual(['M2609', '2026', '2025', 'H2610G3'])
    expect(v.lines).toEqual([])
    // 응답지를 넣으면 지도가 채워진다
    const rec = sheet('e1', '2026-10-20', [['R3-D2', 1, 3]])
    const after = composeGoalReach(base({ scores: [{ takenAt: '2026-10-13T03:00:00.000Z', total: 62, grade: null, source: 'score_only' }], records: [rec], exams: EXAMS, takenExamIds: ['2026'] }))
    expect(after.stage).toBe('ready')
    expect(Object.keys(after.map.cells).length).toBeGreaterThan(5)
    expect(after.recommend.map((r) => r.examId)).not.toContain('2026')
  })
})

describe('학습지도는 문항을 내지 않는다 · 칸 상태의 재료는 응답지뿐', () => {
  it('화면 한 벌에 풀 문항 목록이 없다 — 추천은 회차 단위뿐', () => {
    const rec = sheet('e1', '2026-10-13', [['R3-D2', 1, 3]])
    const v = composeGoalReach(base({ records: [rec], scores: [{ takenAt: rec.takenAt, total: 68, grade: null, source: 'sheet' }], planAsOf: '2026-10-01T03:00:00.000Z', exams: EXAMS })) as unknown as Record<string, unknown>
    for (const closed of ['todo', 'dueChecks', 'checks', 'pool']) expect(closed in v, closed).toBe(false)
    expect(JSON.stringify(v.recommend)).not.toMatch(/#\d+/) // 추천에 문항 id(회차#번호)가 없다
    expect(JSON.stringify(v.checkpoints)).not.toMatch(/"items"/)
  })
  it('화면 · 서버 코드에 문항을 배치하는 길이 없다(닫은 경로)', () => {
    const root = path.resolve(__dirname, '../../../../..')
    const screen = fs.readFileSync(path.join(root, 'components/csat/goal/GoalReachScreen.tsx'), 'utf8')
    expect(screen).not.toMatch(/place_check|이번 주에 풀 기출|점검 문항 받기|todo-cell|due-check/)
    // 기출분석으로 가는 길은 「분석할 문항」 한 곳뿐이다(풀게 하는 것이 아니라 분석 환경으로 넘긴다)
    // 새 화면(v2)은 같은 링크에 지도 복귀 정보만 더해 두 갈래로 적는다 — 둘 다 「분석할 문항」(analyze-item) 한 줄 안이다
    expect(screen.match(/\/csat\/item\//g)?.length).toBe(2)
    const lines = screen.split('\n').filter((l) => l.includes('/csat/item/'))
    expect(lines).toHaveLength(1)
    expect(screen.slice(Math.max(0, screen.indexOf(lines[0]) - 300), screen.indexOf(lines[0]))).toContain('data-testid="analyze-item"')
    const server = fs.readFileSync(path.join(root, 'lib/csat/map/v5/server.ts'), 'utf8')
    expect(server).not.toMatch(/loadCheckPool|loadItemAnswers|pickCheckItems/)
    expect(server).toMatch(/export async function placeCheck\(\): Promise<never>/)
    const load = fs.readFileSync(path.join(root, 'lib/csat/map/v5/load.ts'), 'utf8')
    expect(load).not.toMatch(/loadItemAnswers|learning_first_attempts|learning_task_attempts/)
  })
  it('응답지 외의 기록(앱 풀이 · 기출분석 · 점검 · 교재 · 참고 기록)은 칸 상태를 바꾸지 않는다', () => {
    const rec = sheet('e1', '2026-10-13', [['R3-D2', 1, 3]])
    const only = cellMap([rec], NOW)
    for (const kind of ['app', 'check', 'textbook', 'reference'] as RecordKind[]) {
      const other = exam(`o-${kind}`, '2026-10-20', [items('R3-D2', 20, 0, {}, kind), items('R4-D3', 0, 20, {}, kind)], { kind })
      expect(cellMap([rec, other], NOW).cells, kind).toEqual(only.cells)
      expect(cellMap([rec, other], NOW).window, kind).toEqual(only.window)
    }
    const v = composeGoalReach(base({ records: [rec, exam('app', '2026-10-25', [items('R3-D2', 30, 0, {}, 'a')], { kind: 'app' })] }))
    expect(v.map.cells['R3-D2']).toMatchObject({ n: 4, correct: 1, state: 'empty' })
    // 응답지가 하나도 없고 다른 기록만 있으면 기록이 없는 것과 같다
    expect(composeGoalReach(base({ records: [exam('app', '2026-10-25', [items('R3-D2', 30, 0)], { kind: 'app' })] })).stage).toBe('need_record')
  })
  it('고1 · 고2 학력평가는 참고 기록 — 넣을 수는 있지만 칸 상태와 추천에 들어가지 않는다', () => {
    expect(['2026', 'M2609', 'H2610G3', 'H2609G2', 'H2603G1'].map(examKind)).toEqual(['suneung', 'mock', 'hak_g3', 'hak_g2', 'hak_g1'])
    expect(['2026', 'M2609', 'H2610G3', 'H2609G2', 'H2603G1'].map(countsTowardCells)).toEqual([true, true, true, false, false])
    expect(['2026', 'M2609', 'H2510G3'].map(examYear)).toEqual([2026, 2026, 2025])
    expect(recommendExams(EXAMS, [], ['R3-D2']).some((r) => r.kind === 'hak_g1' || r.kind === 'hak_g2')).toBe(false)
  })
})

describe('회차 추천', () => {
  it('아직 기록이 없는 회차 가운데 수능 · 모의평가 먼저 → 최근 학년도 → 채울 칸의 문항이 많은 회차', () => {
    const r = recommendExams(EXAMS, ['M2609'], ['R3-D2', 'R2-D2'])
    expect(r.map((x) => x.examId)).toEqual(['2026', '2025', 'H2610G3'])
    expect(r[0]).toMatchObject({ gapItems: 3, gapCells: ['R3-D2', 'R2-D2'] })
    expect(r[0].why).toEqual(['수능 · 2026학년도', '채울 칸의 문항 3개(2칸)'])
    expect(recommendExams(EXAMS, EXAMS.map((e) => e.id), ['R3-D2'])).toEqual([])
  })
})

describe('기록 규칙이 화면 한 벌에 그대로 걸린다', () => {
  it('지난 날짜의 응답지를 나중에 넣으면 지도 · 달라진 것이 실제 시점 순으로 다시 계산된다', () => {
    const june = sheet('june', '2026-06-04', [['R3-D2', 0, 4]])
    const oct = sheet('oct', '2026-10-13', [['R3-D2', 4, 0]])
    const before = composeGoalReach(base({ records: [june, oct] }))
    expect(before.map.cells['R3-D2']).toMatchObject({ n: 8, correct: 4, state: 'shaky' })
    const sept = sheet('sept', '2026-09-03', [['R3-D2', 1, 3]], { enteredAt: '2026-10-31T12:00:00.000Z' })
    const after = composeGoalReach(base({ records: [june, oct, sept] }))
    expect(after.map.cells['R3-D2']).toMatchObject({ n: 12, correct: 5, state: 'empty' })
    expect(after.gap!.order.map((g) => g.cell)).toContain('R3-D2')
    expect(after.changes.since).toBe(oct.takenAt)
    expect(before.changes.cells.find((c) => c.cell === 'R3-D2')).toMatchObject({ before: 'empty', after: 'shaky', beforeCount: [0, 4], afterCount: [4, 8] })
    expect(after.changes.cells.find((c) => c.cell === 'R3-D2')).toBeUndefined()
  })
  it('찍음 표시 문항은 정답으로 세지 않고, 풀어 본 문항은 칸 상태에 들어가지 않는다', () => {
    const rec = exam('e', '2026-10-13', [items('R4-D3', 3, 0, { mark: 'guess' }, 'g'), items('R4-D3', 1, 0, {}, 'r'), items('R4-D3', 10, 0, { seenBefore: true }, 's')])
    const v = composeGoalReach(base({ goal: { targetGrade: 1, targetDate: '2026-12-27', weeklyMinutes: 300 }, records: [rec] }))
    expect(v.map.cells['R4-D3']).toMatchObject({ n: 4, correct: 1, guessedCorrect: 3, state: 'empty' })
  })
  it('한 회로는 확정하지 않는다 — 칸마다 1~2문항이면 자료 부족이고 「3문항이 되면」 이라고 말한다', () => {
    const one = exam('one', '2026-10-13', [items('R3-D2', 2, 0)])
    const v = composeGoalReach(base({ records: [one] }))
    expect(v.map.cells['R3-D2']).toMatchObject({ n: 2, correct: 2, state: 'insufficient' })
    expect(v.gap!.order.map((g) => g.cell)).toContain('R3-D2') // 다 맞혔어도 2문항이면 채워졌다고 하지 않는다
    expect(v.guidance.find((g) => g.cell === 'R3-D2')!.accumulate).toBe('지금 2문항 중 2개 맞힘 — 3문항이 되면 판단할 수 있어요')
    const two = composeGoalReach(base({ records: [one, exam('two', '2026-10-20', [items('R3-D2', 2, 0, {}, 'b')])] }))
    // v5-canon-1.14 · S-7 — 4문항 다 맞혀도 「안정(문항 적음)」: 채울 칸에 「확인할 칸」 으로 남는다 · 5문항부터 안정
    expect(two.map.cells['R3-D2']).toMatchObject({ n: 4, correct: 4, state: 'stable_few' })
    expect(two.gap!.order.find((g) => g.cell === 'R3-D2')).toMatchObject({ kind: 'confirm' })
    const three = composeGoalReach(base({ records: [one, exam('two', '2026-10-20', [items('R3-D2', 2, 0, {}, 'b')]), exam('three', '2026-10-27', [items('R3-D2', 1, 0, {}, 'c')])] }))
    expect(three.map.cells['R3-D2']).toMatchObject({ n: 5, correct: 5, state: 'stable' })
    expect(three.gap!.order.map((g) => g.cell)).not.toContain('R3-D2')
  })
})

describe('계획 · 한 것 표시 · 2주 점검 · 조정', () => {
  const rec = sheet('e1', '2026-10-13', [['R3-D2', 1, 3]])
  const score = [{ takenAt: rec.takenAt, total: 68, grade: null, source: 'sheet' as const }]
  const planAsOf = '2026-10-15T03:00:00.000Z' // 1주차 10-15 · 2주차 10-22 · 점검 기준일 10-29 · NOW(11-01) = 3주차
  it('학습자가 고른 것으로 계획이 만들어지고, 시간이 모자라면 비율과 선택지를 그대로 낸다', () => {
    const wide = sheet('e0', '2026-10-13', marginCells(3).map((c) => [c, 0, 4] as [CellId, number, number]))
    const v = composeGoalReach(base({ records: [wide], scores: score, goal: { targetGrade: 3, targetDate: '2026-11-15', weeklyMinutes: 40 }, choices: [{ cell: 'R3-D2', method: 'evidence_first', itemsPerWeek: 5 }] }))
    expect(v.lines.find((l) => l.cell === 'R3-D2')).toMatchObject({ method: 'evidence_first', itemsPerWeek: 5, source: 'learner' })
    expect(v.alloc!.coverage).toBeLessThan(1)
    expect(v.outlook!.level).toBe('risk')
    expect(v.outlook!.levers).toEqual(expect.arrayContaining(['주간 시간 늘리기', '목표일 늦추기', '계획에 넣은 칸 줄이기']))
  })
  it('주간 진행은 학습자의 한 것 표시로 — 표시만으로는 칸 상태가 바뀌지 않는다', () => {
    const at = '2026-10-17T03:00:00.000Z' // 1주차
    const none = composeGoalReach(base({ asOf: at, records: [rec], scores: score, planAsOf }))
    expect(none.progress).toMatchObject({ week: 1, planned: 1, done: 0, cells: [{ cell: 'R3-D2', done: false }] })
    const marked = composeGoalReach(base({ asOf: at, records: [rec], scores: score, planAsOf, done: [{ cell: 'R3-D2', week: 1, done: false }, { cell: 'R3-D2', week: 1, done: true }] }))
    expect(marked.progress).toMatchObject({ planned: 1, done: 1, rate: 1 })
    expect(marked.map.cells).toEqual(none.map.cells)
    expect(marked.gap!.order.map((g) => g.cell)).toEqual(none.gap!.order.map((g) => g.cell))
    // 지난주에 한 것 표시가 없으면 전망이 내려간다
    expect(composeGoalReach(base({ records: [rec], scores: score, planAsOf })).outlook!.level).toBe('risk')
    expect(composeGoalReach(base({ records: [rec], scores: score, planAsOf, done: [{ cell: 'R3-D2', week: 2, done: true }] })).outlook!.level).not.toBe('risk')
  })
  it('2주 점검 — 이번 주기에 넣은 응답지가 없으면 「모으는 중」(막다른 「자료 부족」 이 아니다 · v5-canon-1.13) + 이어 가기 또는 변경 중 선택 · 실행 점검', () => {
    const v = composeGoalReach(base({ records: [rec], scores: score, planAsOf, exams: EXAMS, takenExamIds: ['2024'] }))
    expect(v.checkDue).toBe(true)
    const c = v.checkpoints.find((x) => x.cell === 'R3-D2')!
    expect(c).toMatchObject({ dueOn: '2026-10-29', method: 'basic' })
    expect(c.result).toMatchObject({ outcome: 'collecting', window: { fresh: 0 } })
    expect(c.result.message).toContain('이번 주기에 넣은 응답지가 아직 없어요')
    expect(c.result.message).not.toContain('자료가 부족')
    expect(c.result.proposals[0]).toMatchObject({ kind: 'keep_basic', label: '같은 방법으로 이어 가기' })
    expect(c.execution).toEqual({ weeks: 2, done: 0 }) // 실행 점검 — 계획한 2주 · 한 것 표시 없음
    expect(c.result.proposals.map((p) => p.kind)).toEqual(expect.arrayContaining(['other_method', 'lower_level']))
    expect(v.recommend.length).toBeGreaterThan(0) // 점검 시점에 풀 회차를 추천한다
  })
  it('2주 점검 — 최근 응답지 3회 누적(새 것에 무게)으로 본다: 안 채워짐 → 제안 · 채워짐 · 전망이 따라 바뀐다(v5-canon-1.13)', () => {
    const bad1 = exam('n1', '2026-10-20', [items('R3-D2', 0, 2, {}, 'n1')]), bad2 = exam('n2', '2026-10-27', [items('R3-D2', 1, 1, {}, 'n2')])
    const not = composeGoalReach(base({ records: [rec, bad1, bad2], scores: score, planAsOf, done: [{ cell: 'R3-D2', week: 2, done: true }] }))
    const c = not.checkpoints[0]
    expect(c.result).toMatchObject({ outcome: 'not_filled', newItems: [2, 8], window: { sheets: 3, fresh: 2 }, before: { state: 'empty', count: [1, 4] }, after: { state: 'empty', count: [2, 8] } })
    expect(c.result.message).toBe('최근 응답지 3회에서 8문항 중 2개 맞힘(최근 것에 무게를 더 두면 31%) — 아직 안정이 아니에요. 같은 방법으로 더 할지, 바꿀지 아래에서 골라요')
    expect(c.execution).toEqual({ weeks: 2, done: 1 }) // 실행 점검 — 2주차만 한 것으로 표시
    expect(c.result.proposals.map((p) => p.kind)).toEqual(['other_method', 'other_method', 'lower_level', 'keep_basic'])
    expect(not.outlook).toMatchObject({ level: 'caution' })
    expect(not.outlook!.reasons.join(' ')).toContain('최근 점검 1칸 중 0칸이 채워졌어요')
    // 최근 3회(앞 회차 무게 × 0.5)에서 무게 둔 정답률 0.81 → 채워짐. 지도(최근 3회 · 무게 없음)는 5/8 흔들림이라 채울 칸에는 아직 남는다 — 판정과 지도는 따로 말한다
    const good1 = exam('g1', '2026-10-20', [items('R3-D2', 2, 0, {}, 'g1')]), good2 = exam('g2', '2026-10-27', [items('R3-D2', 2, 0, {}, 'g2')])
    const filled = composeGoalReach(base({ records: [rec, good1, good2], scores: score, planAsOf, done: [{ cell: 'R3-D2', week: 2, done: true }] }))
    expect(filled.checkpoints[0].result).toMatchObject({ outcome: 'filled', newItems: [5, 8], proposals: [] })
    expect(filled.map.cells['R3-D2']).toMatchObject({ n: 8, correct: 5, state: 'shaky' })
    expect(filled.outlook!.level).toBe('on_track')
    // 이번 주기 응답지에 그 칸 문항이 2개뿐이어도 누적 창(최근 3회)에 3문항이 넘으면 판정한다 — 새 것에 무게: (0.5×1 + 1×2) / (0.5×4 + 1×2) = 0.625
    expect(composeGoalReach(base({ records: [rec, good1], scores: score, planAsOf })).checkpoints[0].result).toMatchObject({ outcome: 'not_filled', newItems: [3, 6], window: { sheets: 2, fresh: 1 } })
    // 이미 고른 점검은 다시 묻지 않는다
    expect(composeGoalReach(base({ records: [rec, bad1, bad2], scores: score, planAsOf, decided: [{ cell: 'R3-D2', dueOn: '2026-10-29' }] })).checkpoints).toEqual([])
  })
  it('같은 방법을 두 번 이어 썼으면 그 방법은 제안 맨 뒤로(없애지 않는다)', () => {
    const st = cellMap([rec], NOW).cells['R3-D2']
    const twice = judgeCheckpoint({ cell: 'R3-D2', since: planAsOf, asOf: NOW, records: [rec], before: st, after: st, method: 'basic', methodHistory: ['basic', 'basic'] })
    expect(twice.proposals.at(-1)).toMatchObject({ kind: 'keep_basic', label: '같은 방법으로 한 번 더(두 번 해 봤어요)' })
  })
  it('목표 등급의 필요 칸이 다 안정이고 실제 점수도 목표면 「닿았다」', () => {
    const full = (id: string, day: string) => sheet(id, day, [])
    const v = composeGoalReach(base({ records: [full('a', '2026-10-06'), full('b', '2026-10-20')], scores: [{ takenAt: '2026-10-20T03:00:00.000Z', total: 74, grade: null, source: 'sheet' }] }))
    expect(v.gap!.order).toEqual([])
    expect(v.reached).toEqual({ cellsMet: true, scoreMet: true })
    expect(composeGoalReach(base({ records: [full('a', '2026-10-06'), full('b', '2026-10-20')], scores: [{ takenAt: '2026-10-20T03:00:00.000Z', total: 66, grade: null, source: 'sheet' }] })).reached).toEqual({ cellsMet: true, scoreMet: false })
  })
})

describe('안내(4단계) — 응답지에서 계산되는 사실만', () => {
  it('근거가 있는 것만 채우고, 없으면 「판단할 자료 부족」 + 기본 방법 · 교재는 준비 중', () => {
    const a = exam('a', '2026-10-06', [items('R4-D3', 1, 1, {}, 'a'), [{ itemId: 'a#33', task: 'R4', level: 3, correct: true, mark: 'guess', seenBefore: false }, { itemId: 'a#34', task: 'R4', level: 3, correct: false, mark: 'timeout', seenBefore: false }], items('R3-D2', 2, 0, {}, 'a')])
    const b = exam('b', '2026-10-20', [items('R4-D3', 0, 2, {}, 'b'), items('R3-D2', 1, 0, {}, 'b')])
    const map = cellMap([a, b], NOW)
    const g = guidanceFor('R4-D3', map.cells['R4-D3'], [a, b], NOW)
    expect(g.lacking).toBe(false)
    expect(g.facts).toEqual([
      '이 칸에서 찍었다고 표시한 문항이 1개예요(그 가운데 1개는 맞혔지만 세지 않았어요)',
      '시간이 없어 못 풀었다고 표시한 문항이 1개예요',
      '응답지 2회 가운데 2회에서 이 칸을 틀렸어요(같은 유형 · 난도에서 되풀이)',
    ])
    expect(g).toMatchObject({ textbook: 'preparing', itemExplanations: [], accumulate: '지금 6문항 중 1개 맞힘' })
    const none = guidanceFor('R3-D2', map.cells['R3-D2'], [a, b], NOW)
    expect(none).toMatchObject({ lacking: true, facts: [] })
    expect(none.basicMethod).toContain('앱 밖에서')
    expect(guidanceFor('L2-D2', { ...map.cells['R3-D2'], cell: 'L2-D2', task: 'L2', level: 2, n: 0, correct: 0 }, [a, b], NOW).basicMethod).toContain('듣기')
    // 화면 한 벌에서도 채울 칸마다 안내가 하나씩 붙는다
    const v = composeGoalReach(base({ goal: { targetGrade: 1, targetDate: '2026-12-27', weeklyMinutes: 300 }, records: [a, b] }))
    expect(v.guidance.map((x) => x.cell)).toEqual(v.gap!.order.map((x) => x.cell))
    expect(v.guidance.filter((x) => !x.lacking).map((x) => x.cell)).toEqual(['R4-D3'])
  })
  it('같은 유형에서 뒤쪽 문항(36번부터)의 정답 수가 앞쪽보다 뚜렷이 낮으면 그 사실을 말한다', () => {
    const mk = (no: number, correct: boolean): RecordItem => ({ itemId: `x#${no}`, task: 'R2', level: 3, correct, mark: 'none', seenBefore: false })
    const r = exam('x', '2026-10-06', [[mk(20, true), mk(21, true), mk(22, true), mk(36, false), mk(37, false), mk(38, true)]])
    const g = guidanceFor('R2-D3', cellMap([r], NOW).cells['R2-D3'], [r], NOW)
    expect(g.facts).toContain('같은 유형에서 앞쪽은 3문항 중 3개, 36번부터는 3문항 중 1개를 맞혔어요')
  })
  it('분석할 문항 — 틀리거나 찍은 문항을 넘기되 문항 정보가 있는 것만 길을 낸다', () => {
    const r = exam('2026', '2026-10-06', [[{ itemId: '2026#31', task: 'R4', level: 3, correct: false, mark: 'none', seenBefore: false }, { itemId: '2026#18', task: 'R5', level: 1, correct: true, mark: 'none', seenBefore: false }, { itemId: '2026#33', task: 'R4', level: 4, correct: true, mark: 'guess', seenBefore: false }, { itemId: '2026#5', task: 'L2', level: 1, correct: false, mark: 'none', seenBefore: false }]])
    expect(wrongItemsOf(r, (id) => id !== '2026#5')).toEqual([
      { itemId: '2026#5', no: 5, cell: 'L2-D1', mark: 'none', hasItemPage: false },
      { itemId: '2026#31', no: 31, cell: 'R4-D3', mark: 'none', hasItemPage: true },
      { itemId: '2026#33', no: 33, cell: 'R4-D4', mark: 'guess', hasItemPage: true },
    ])
  })
})

describe('화면 확인용 시계는 운영에서 무시된다', () => {
  it('CSAT_GOAL_TEST_NOW 는 개발 환경에서만 듣는다', () => {
    const real = new Date('2026-11-15T00:00:00.000Z')
    expect(goalNow({ NODE_ENV: 'development', CSAT_GOAL_TEST_NOW: '2026-10-01T00:00:00.000Z' }, real).toISOString()).toBe('2026-10-01T00:00:00.000Z')
    expect(goalNow({ NODE_ENV: 'production', CSAT_GOAL_TEST_NOW: '2026-10-01T00:00:00.000Z' }, real)).toBe(real)
    expect(goalNow({ NODE_ENV: 'development', CSAT_GOAL_TEST_NOW: '엉뚱한 값' }, real)).toBe(real)
    expect(goalNow({ NODE_ENV: 'development' }, real)).toBe(real)
  })
})

describe('화면 문구', () => {
  it('판정 · 진단 확정 표현이 없다(정본 §2 의 말하는 방식)', () => {
    const root = path.resolve(__dirname, '../../../../..')
    const files = ['components/csat/goal/GoalReachScreen.tsx', 'lib/csat/map/v5/check.ts', 'lib/csat/map/v5/plan.ts', 'lib/csat/map/v5/input-only.ts']
    const banned = /진단 결과|판정했|판정 결과|원인은 |원인입니다|원인이에요|확정|때문에 틀렸|당신의 약점|취약점은/
    for (const f of files) {
      const text = fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/**')).join('\n')
      expect(text.match(banned)?.[0] ?? null, f).toBeNull()
    }
  })
})
