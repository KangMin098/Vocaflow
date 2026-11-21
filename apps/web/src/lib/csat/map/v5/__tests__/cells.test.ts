// apps/web/src/lib/csat/map/v5/__tests__/cells.test.ts
// 칸 상태 계산 — 정본 §1-4 · §1-5 의 규칙을 고정한다(시각은 전부 주입 · 시계를 읽지 않는다).

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { cellChanges, cellMap, lateDrop, stateOf, statusOf, timeline, windowOf, type LearnerRecord, type Mark, type RecordItem, type RecordKind } from '../cells'
import { CANON_REV, exactCells, gradeOfScore, levelOfWrongRate, marginCells, taskOfType, typeMeanLevel, type Level, type TaskId } from '../definition'
import { mapEngine } from '../engine'
import requirementsData from '../requirements.data.json'

const item = (task: TaskId, level: Level, correct: boolean, extra: Partial<RecordItem> = {}): RecordItem => ({ itemId: null, task, level, correct, mark: 'none' as Mark, seenBefore: false, ...extra })
const rec = (id: string, takenAt: string, items: RecordItem[], extra: Partial<LearnerRecord> = {}): LearnerRecord => ({ id, kind: 'exam' as RecordKind, takenAt: `${takenAt}T09:00:00.000Z`, enteredAt: `${takenAt}T20:00:00.000Z`, marksAsked: true, items, ...extra })
const many = (task: TaskId, level: Level, right: number, wrong: number) => [...Array(right).fill(0).map(() => item(task, level, true)), ...Array(wrong).fill(0).map(() => item(task, level, false))]
const AS_OF = '2026-11-01T00:00:00.000Z'

describe('v5 정의', () => {
  it('필요 수준표 사본이 정본 파일과 같다', () => {
    const root = path.resolve(__dirname, '../../../../../../../..')
    const doc = JSON.parse(fs.readFileSync(path.join(root, 'docs/csat-learner/v5/grade-requirements-v2.json'), 'utf8'))
    expect(requirementsData).toEqual(doc)
    expect(CANON_REV).toBe('v5-canon-1.15')
  })
  it('난도 단계 경계 · 유형 평균 규칙 · 여유 판은 딱 맞춘 판 이상', () => {
    expect([0.149, 0.15, 0.349, 0.35, 0.549, 0.55].map(levelOfWrongRate)).toEqual([1, 2, 2, 3, 3, 4])
    expect(taskOfType('R-BLANK')).toBe('R4')
    expect(typeMeanLevel('R-INSERT', 'R2')).toBe(3) // 통계가 없는 새 문항 = 유형 평균
    expect(typeMeanLevel(null, 'L3')).toBe(1)
    expect(typeMeanLevel('없는유형', null)).toBeNull()
    expect(exactCells(3).every((c) => marginCells(3).includes(c))).toBe(true)
    expect(marginCells(3)).toEqual(expect.arrayContaining(['R2-D2', 'R3-D2', 'V2-D2']))
    expect([95, 90, 89, 70, 19].map(gradeOfScore)).toEqual([1, 1, 2, 3, 9])
  })
  it('엔진 스위치 — 기본은 v4, 명시할 때만 v5', () => {
    expect(mapEngine({})).toBe('v4')
    expect(mapEngine({ CSAT_MAP_ENGINE: 'v5' })).toBe('v5')
    expect(mapEngine({ CSAT_MAP_ENGINE: 'V5' })).toBe('v4')
  })
})

describe('칸 상태', () => {
  it('경계 — 안정 0.75 이상 · 5문항 이상 / 안정(문항 적음) 3~4문항 / 흔들림 0.50 이상 / 비어 있음 / 자료 부족(3개 미만)', () => {
    expect(stateOf(2, 2)).toBe('insufficient')
    // v5-canon-1.14 · S-7 — 3/4 · 3/3 · 4/4 는 「안정(문항 적음)」 · 5문항부터 「안정」
    expect(stateOf(4, 3)).toBe('stable_few')
    expect(stateOf(3, 3)).toBe('stable_few')
    expect(stateOf(4, 4)).toBe('stable_few')
    expect(stateOf(5, 4)).toBe('stable')
    expect(stateOf(5, 3)).toBe('shaky')
    expect(stateOf(8, 6)).toBe('stable')
    expect(stateOf(4, 2)).toBe('shaky')
    expect(stateOf(4, 1)).toBe('empty')
    expect(stateOf(3, 0)).toBe('empty')
  })
  it('개수를 함께 돌려준다 · 기록이 없는 칸은 자료 부족 0문항', () => {
    const map = cellMap([rec('a', '2026-10-01', many('R4', 3, 3, 1))], AS_OF)
    expect(map.cells['R4-D3']).toMatchObject({ n: 4, correct: 3, state: 'stable_few', records: 1 })
    expect(statusOf(map, 'R2-D3')).toMatchObject({ n: 0, correct: 0, state: 'insufficient' })
  })
  it('찍음 표시 문항은 맞혔어도 정답으로 세지 않는다 · 못 풂은 틀린 것', () => {
    const items = [item('R3', 2, true), item('R3', 2, true), item('R3', 2, true, { mark: 'guess' }), item('R3', 2, false, { mark: 'timeout' })]
    const c = cellMap([rec('a', '2026-10-01', items)], AS_OF).cells['R3-D2']
    expect(c).toMatchObject({ n: 4, correct: 2, guessed: 1, guessedCorrect: 1, timedOut: 1, state: 'shaky' })
    // 같은 답을 표시 없이 넣었다면 3/4 = 안정(문항 적음) — 표시가 없으면 칸이 부풀려진다
    const plain = cellMap([rec('a', '2026-10-01', items.map((i) => ({ ...i, mark: 'none' as Mark })), { marksAsked: false })], AS_OF).cells['R3-D2']
    expect(plain).toMatchObject({ correct: 3, state: 'stable_few', marksUnknown: 4 })
  })
  it('전에 풀어 본 문항과 응답지가 아닌 기록(앱 풀이 · 교재 · 참고 기록)은 칸 상태에 들어가지 않는다', () => {
    const seen = many('E2', 1, 3, 0).map((i) => ({ ...i, seenBefore: true }))
    const map = cellMap([
      rec('exam', '2026-10-01', [...many('E2', 1, 1, 2), ...seen]),
      rec('book', '2026-10-05', many('E2', 1, 10, 0), { kind: 'textbook' }),
      rec('app', '2026-10-06', many('E2', 1, 10, 0), { kind: 'app' }),
      rec('ref', '2026-10-07', many('E2', 1, 10, 0), { kind: 'reference' }),
    ], AS_OF)
    expect(map.cells['E2-D1']).toMatchObject({ n: 3, correct: 1, state: 'empty' })
    expect(map.window.records).toBe(1)
  })
  it('과제나 단계를 모르는 문항은 세지 않는다', () => {
    const map = cellMap([rec('a', '2026-10-01', [{ itemId: null, task: null, level: null, correct: true, mark: 'none', seenBefore: false }, ...many('R5', 1, 3, 0)])], AS_OF)
    expect(Object.keys(map.cells)).toEqual(['R5-D1'])
  })
})

describe('실제 시점 순 · 최근 창', () => {
  const old = rec('old', '2026-03-10', many('R4', 3, 0, 4))
  const e1 = rec('e1', '2026-06-04', many('R4', 3, 1, 3))
  const e2 = rec('e2', '2026-09-03', many('R4', 3, 2, 2))
  const e3 = rec('e3', '2026-10-13', many('R4', 3, 4, 0))
  it('최근 시험 3회만 센다 — 그 이전은 이력', () => {
    const w = windowOf([old, e1, e2, e3], AS_OF)
    expect(w.rule).toBe('exams')
    expect(w.inWindow.map((r) => r.id)).toEqual(['e1', 'e2', 'e3'])
    expect(w.history.map((r) => r.id)).toEqual(['old'])
    expect(cellMap([old, e1, e2, e3], AS_OF).cells['R4-D3']).toMatchObject({ n: 12, correct: 7 })
  })
  it('최근 8주에 응답지가 더 많이 잡히면 8주 창 — 8주 안에 네 회를 넣었을 때', () => {
    const sheet = (id: string, d: string) => rec(id, d, many('R2', 3, 2, 0))
    const w = windowOf([sheet('a0', '2026-07-01'), sheet('a1', '2026-09-20'), sheet('a2', '2026-10-01'), sheet('a3', '2026-10-10'), sheet('a4', '2026-10-20')], AS_OF)
    expect(w.rule).toBe('days')
    expect(w.inWindow.map((r) => r.id)).toEqual(['a1', 'a2', 'a3', 'a4'])
    expect(w.history.map((r) => r.id)).toEqual(['a0'])
  })
  it('입력 순서가 아니라 실제 시점 순 — 넣는 순서를 바꿔도 결과가 같다', () => {
    const a = cellMap([old, e1, e2, e3], AS_OF), b = cellMap([e3, old, e2, e1], AS_OF)
    expect(b.cells).toEqual(a.cells)
  })
  it('지난 시험을 나중에 넣으면 그 시점 자리에 끼어 들어가고 그 뒤의 지도가 다시 계산된다', () => {
    const before = timeline([e1, e3])
    expect(before.map((t) => t.recordId)).toEqual(['e1', 'e3'])
    expect(before[1].map.cells['R4-D3']).toMatchObject({ n: 8, correct: 5, state: 'shaky' })
    // 9월 시험(e2)을 11월에 입력 — enteredAt 은 가장 늦지만 자리는 e1 과 e3 사이
    const late = { ...e2, enteredAt: '2026-11-05T10:00:00.000Z' }
    const after = timeline([e1, e3, late])
    expect(after.map((t) => t.recordId)).toEqual(['e1', 'e2', 'e3'])
    expect(after[1].map.cells['R4-D3']).toMatchObject({ n: 8, correct: 3, state: 'empty' })
    expect(after[2].map.cells['R4-D3']).toMatchObject({ n: 12, correct: 7, state: 'shaky' })
    // e1 시점의 지도는 그대로다(그 뒤만 달라진다)
    expect(after[0].map.cells).toEqual(before[0].map.cells)
  })
  it('asOf 보다 뒤의 기록은 보지 않는다 · 달라진 것은 상태가 바뀐 칸만', () => {
    const june = cellMap([e1, e2, e3], '2026-06-30T00:00:00.000Z'), now = cellMap([e1, e2, e3], AS_OF)
    expect(june.cells['R4-D3']).toMatchObject({ n: 4, correct: 1, state: 'empty' })
    expect(cellChanges(june, now)).toEqual([{ cell: 'R4-D3', before: 'empty', after: 'shaky', beforeCount: [1, 4], afterCount: [7, 12] }])
    expect(cellChanges(now, now)).toEqual([])
  })
})

describe('응답지에서 계산되는 시간 사실', () => {
  it('못 풂 표시와 뒤쪽 같은 과제의 정답 수를 사실로 돌려준다', () => {
    const mk = (no: number, task: TaskId, correct: boolean, mark: Mark = 'none') => ({ ...item(task, 3, correct, { mark }), no })
    const out = lateDrop([mk(31, 'R4', true), mk(32, 'R4', true), mk(36, 'R2', false), mk(37, 'R2', false, 'timeout'), mk(38, 'R2', true, 'guess'), mk(20, 'R3', true), mk(40, 'R3', false, 'timeout')])
    expect(out).toMatchObject({ timedOut: 2, firstTimedOutNo: 37, early: [1, 1], late: [0, 4], tasksCompared: ['R2', 'R3'] })
  })
})
