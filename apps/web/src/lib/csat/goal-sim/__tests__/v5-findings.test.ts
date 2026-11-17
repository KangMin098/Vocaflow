// apps/web/src/lib/csat/goal-sim/__tests__/v5-findings.test.ts
//
// 가상 학습자(B-1)가 찾은 학습지도 v5 의 말 문제 — 재현 테스트(트랙 B 요청서 requests/sim.md 의 근거).
// `it.fails` 는 **고쳐졌을 때의 기대**를 적은 것이다: 지금은 결함이 있어 실패하고(그래서 이 묶음은 통과), 고치면 빨개진다 → 그때 `it` 으로 바꾼다.
// F1 · F2 · F3 은 화면의 말(outlook-says.ts — 계산값 그대로 · 표시만)로 고쳤다(2라운드) — 「지금」 은 계산값 그대로임을, 「고침」 은 화면이 하는 말을 본다.
// F4 는 점검 판정 계산을 바꿔야 해서 정본 제안(B1_CANON_PROPOSALS.md)으로 남겼다 — it.fails 그대로.

import { describe, expect, it } from 'vitest'

import { composeGoalReach, type ComposeInput } from '@/lib/csat/map/v5/compose'
import { marginCells } from '@/lib/csat/map/v5/definition'
import { NO_CELLS_REASON, outlookSays, WEEKLY_LEVER } from '@/lib/csat/map/v5/outlook-says'

import { examCatalog, makeSheet, seeded } from '../sheet'
import { criterionOf, thetaForScore } from '../model'
import { kiceExams, PARAMS, START } from './fixtures'

const suneung = criterionOf('suneung')
const exams = kiceExams()
const DAY = 86_400_000
const at = (d: number, h = 12) => new Date(Date.parse(START) + d * DAY + h * 3_600_000).toISOString()

function sheetAt(score: number, examIndex: number, day: number) {
  const theta = thetaForScore(exams, {}, score, PARAMS)
  return makeSheet(exams[examIndex], suneung, { theta, offsets: {} }, { byCell: {}, transfer: 0 }, PARAMS, seeded(`f|${score}|${examIndex}`), at(day, 0))
}
function input(over: Partial<ComposeInput>): ComposeInput {
  return { basis: 'kice3', asOf: at(0), goal: { targetGrade: 3, targetDate: at(84).slice(0, 10), weeklyMinutes: 300 }, records: [], scores: [], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: examCatalog(exams), takenExamIds: [], done: [], decided: [], ...over }
}

describe('F1 · 필요 수준표가 빈 등급을 목표로 하면 「채울 칸이 남아 있지 않아요」 라고 한다', () => {
  const s = sheetAt(25, 0, 0)
  const v = composeGoalReach(input({ goal: { targetGrade: 7, targetDate: at(84).slice(0, 10), weeklyMinutes: 300 }, records: [s.record], scores: [{ takenAt: s.record.takenAt, total: s.total, grade: null, source: 'sheet' }], takenExamIds: [exams[0].id], planAsOf: at(0) }))
  it('사실 — 고3 · 수능 기준 7 · 8 · 9등급의 여유 판이 비어 있다', () => {
    expect(marginCells(7, 'kice3')).toEqual([]); expect(marginCells(8, 'kice3')).toEqual([]); expect(marginCells(9, 'kice3')).toEqual([])
    expect(marginCells(7, 'g1')).toEqual([]); expect(marginCells(7, 'g2')).toEqual([])
  })
  it('지금 — 점수는 목표 미만인데 채울 칸 0 · 전망 「순조」', () => {
    expect(v.reached.scoreMet).toBe(false)
    expect(v.gap?.order).toEqual([])
    expect(v.outlook?.level).toBe('on_track')
    expect(v.outlook?.reasons[0]).toContain('채울 칸이 남아 있지 않아요')
  })
  it('고침(화면의 말) — 표가 없는 목표에서는 「채울 칸 없음 = 다 됐다」 로 읽히는 말을 하지 않는다', () => {
    const says = outlookSays(v, 7)!
    expect(says.why).toBe('no_table')
    expect(says.reasons).not.toContain(NO_CELLS_REASON)
    expect(says.reasons[0]).toContain('7등급에 필요한 칸 기준표가 아직 없어요')
  })
})

describe('F2 · 계획 뒤 응답지를 다시 넣지 않으면 점검은 모두 「자료 부족」 인데 전망은 「순조」', () => {
  // 응답지는 계획 전날 본 것(그날의 응답지가 점검에 섞이는 문제는 F4 에서 따로 본다)
  const s = sheetAt(65, 0, -1)
  const base = input({ records: [s.record], scores: [{ takenAt: s.record.takenAt, total: s.total, grade: null, source: 'sheet' }], takenExamIds: [exams[0].id] })
  const plan = composeGoalReach({ ...base, planAsOf: at(0) })
  const frozen = { savedAt: at(0), goalVersionId: null, lines: plan.lines, alloc: plan.alloc! }
  // 계획대로 「한 것 표시」 를 2주 다 했고, 응답지는 더 넣지 않았다
  const done = [1, 2].flatMap((week) => frozen.alloc.weeks.find((w) => w.week === week)!.cells.map((cell) => ({ cell, week, done: true })))
  const v = composeGoalReach({ ...base, asOf: at(15), planAsOf: at(0), frozen, done })
  it('지금 — 2주 점검이 열렸고 전부 「insufficient」 · 전망 순조', () => {
    expect(v.checkpoints.length).toBeGreaterThan(0)
    expect(v.checkpoints.every((c) => c.result.outcome === 'insufficient')).toBe(true)
    expect(v.outlook?.level).toBe('on_track')
  })
  it('고침(화면의 말) — 확인할 응답지가 없다는 사실을 첫 사유로 말한다(제목 이름 「순조」 는 용어표 그대로 — 정본 제안 P-2)', () => {
    const says = outlookSays(v, 3)!
    expect(says.why).toBe('no_new_sheet')
    expect(says.reasons[0]).toContain('응답지')
    expect(says.levers[0]).toBe('추천 회차를 풀고 응답지 넣기')
  })
})

describe('F3 · 목표일까지 2주가 안 되면 「주간 시간 늘리기」 를 내놓지만 늘려도 들어가지 않는다', () => {
  const s = sheetAt(65, 0, 0)
  const v = composeGoalReach(input({ goal: { targetGrade: 3, targetDate: at(10).slice(0, 10), weeklyMinutes: 300 }, records: [s.record], scores: [{ takenAt: s.record.takenAt, total: s.total, grade: null, source: 'sheet' }], takenExamIds: [exams[0].id], planAsOf: at(0) }))
  it('지금 — 남은 주 1 · 배분 0% · 선택지에 주간 시간', () => {
    expect(v.alloc?.weeksAvailable).toBe(1)
    expect(v.alloc?.coverage).toBe(0)
    expect(v.outlook?.levers).toContain('주간 시간 늘리기')
  })
  it('사실 — 주간 시간을 크게 늘려도 배분은 그대로 0%', () => {
    const more = composeGoalReach(input({ goal: { targetGrade: 3, targetDate: at(10).slice(0, 10), weeklyMinutes: 3000 }, records: [s.record], scores: [{ takenAt: s.record.takenAt, total: s.total, grade: null, source: 'sheet' }], takenExamIds: [exams[0].id], planAsOf: at(0) }))
    expect(more.alloc?.coverage).toBe(0)
  })
  it('고침(화면의 말) — 남은 주가 한 칸 주기(2주)보다 짧으면 「주간 시간 늘리기」 를 내놓지 않고 까닭을 말한다', () => {
    const says = outlookSays(v, 3)!
    expect(says.levers).not.toContain(WEEKLY_LEVER)
    expect(says.reasons.join(' ')).toContain('한 칸 주기(2주)가 들어가지 않아요')
  })
})

describe('F4 · 계획을 세운 날 본 응답지(계획의 근거)가 2주 점검의 「그 뒤로 넣은 응답지」 로 다시 세어진다', () => {
  // 0일 아침에 본 응답지로 지도를 보고 같은 날 계획을 저장 → 2주 뒤 새 응답지 없이 점검
  const s = sheetAt(65, 0, 0)
  const base = input({ records: [s.record], scores: [{ takenAt: s.record.takenAt, total: s.total, grade: null, source: 'sheet' }], takenExamIds: [exams[0].id] })
  const plan = composeGoalReach({ ...base, planAsOf: at(0) })
  const frozen = { savedAt: at(0), goalVersionId: null, lines: plan.lines, alloc: plan.alloc! }
  const v = composeGoalReach({ ...base, asOf: at(15), planAsOf: at(0), frozen })
  it('지금 — 연습 전 응답지 하나로 점검 판정(채워짐 / 안 채워짐)이 나온다', () => {
    expect(v.checkpoints.length).toBeGreaterThan(0)
    expect(v.checkpoints.some((c) => c.result.outcome === 'filled' || c.result.outcome === 'not_filled')).toBe(true)
    expect(v.checkpoints.every((c) => c.since <= s.record.takenAt)).toBe(true)
  })
  it.fails('기대 — 계획을 세우기 전(또는 그 근거가 된) 응답지는 점검 판정에 넣지 않는다', () => {
    expect(v.checkpoints.every((c) => c.result.outcome === 'insufficient')).toBe(true)
  })
})
