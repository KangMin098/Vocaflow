// apps/web/src/lib/csat/goal-sim/__tests__/goal-sim.test.ts
//
// 목표 도달 가상 학습자(B-1) — 수준표 · 응답지 · 연습 가정 · 반복 루프 · 경계 상황 · 묶음 요약. 합성 회차 · 씨앗 · 시각 고정(결정적).

import { describe, expect, it } from 'vitest'

import { marginCells } from '@/lib/csat/map/v5/definition'

import { cohortOf, runGrid, summarize } from '../cohort'
import { runEdges } from '../edges'
import { runLearner, type RunInput } from '../loop'
import { boostOf, criterionOf, expectedScore, gradeRange, levelTable, NO_BOOST, pCorrect, thetaForScore, trueCellRates } from '../model'
import { ASSUMPTIONS, assumptionOf, practiceWeek } from '../practice'
import { examCatalog, makeSheet, seeded } from '../sheet'
/* eslint-disable @typescript-eslint/ban-ts-comment -- 가상 학습자 2.1판(형 선언이 없는 자바스크립트 모듈)과 같은 식인지 대조한다 */
// @ts-ignore
import { pCorrect as pCorrectV21 } from '../../../../../../../scripts/csat/virtual/model.mjs'
/* eslint-enable @typescript-eslint/ban-ts-comment */
import { g1Exams, kiceExams, PARAMS, START } from './fixtures'

const suneung = criterionOf('suneung'), g1 = criterionOf('g1')

describe('모형 · 수준표', () => {
  it('정답 확률 식이 가상 학습자 2.1판과 같다', () => {
    for (const [t, b, a] of [[0, 0, 2.8], [1.2, -0.4, 1.6], [-2, 1, 3.4]]) expect(pCorrect(t, b, a, 0.2)).toBeCloseTo(pCorrectV21(t, b, a, 0.2) as number, 12)
  })
  it('θ 를 맞추면 기대 총점이 목표 점수가 된다', () => {
    const exams = kiceExams()
    for (const score of [45, 65, 85]) {
      const theta = thetaForScore(exams, { V2: -0.6, _other: 0.1 }, score, PARAMS)
      expect(expectedScore(exams, { theta, offsets: { V2: -0.6, _other: 0.1 } }, NO_BOOST, PARAMS)).toBeCloseTo(score, 1)
    }
  })
  it('수준표 — 등급대 5 · 위 등급대일수록 칸 정답 확률이 높다 · 출처 표시(수능 보정 · 학평 가정 · 난도 관측)', () => {
    const rows = levelTable('suneung', kiceExams(), PARAMS)
    expect(rows.map((r) => r.band)).toEqual(['top', 'upper', 'mid', 'lower', 'bottom'])
    for (let i = 1; i < rows.length; i++) for (const c of Object.keys(rows[i].cells)) expect(rows[i - 1].cells[c].p).toBeGreaterThan(rows[i].cells[c].p)
    expect(rows[0].sources).toMatchObject({ itemDifficulty: '관측', ability: '보정', taskOffsets: '가정' })
    expect(levelTable('g1', g1Exams(), PARAMS)[0].sources.ability).toBe('가정')
    expect(rows[2].score).toBe(65)
  })
  it('연습 효과는 그 칸에 · transfer 만큼 같은 과제 다른 단계에 번진다', () => {
    const b = { byCell: { 'R4-D3': 0.4, 'R3-D2': 0.2 }, transfer: 0.5 }
    expect(boostOf(b, 'R4', 3)).toBeCloseTo(0.4)
    expect(boostOf(b, 'R4', 2)).toBeCloseTo(0.2)
    expect(boostOf(b, 'V2', 2)).toBe(0)
    expect(boostOf(b, null, null)).toBe(0)
  })
})

describe('응답지 · 연습 가정', () => {
  const ab = { theta: 0.3, offsets: {} }
  it('같은 씨앗이면 같은 응답지 · 총점은 맞힌 문항 배점의 합', () => {
    const ex = kiceExams()[0]
    const a = makeSheet(ex, suneung, ab, NO_BOOST, PARAMS, seeded('s'), START), b = makeSheet(ex, suneung, ab, NO_BOOST, PARAMS, seeded('s'), START)
    expect(a).toEqual(b)
    expect(a.total).toBe(ex.items.reduce((s, it, i) => s + (a.record.items[i].correct ? it.points : 0), 0))
    expect(a.record).toMatchObject({ kind: 'exam', track: 'kice3', marksAsked: true, takenAt: START })
  })
  it('고1 학력평가 듣기는 한 덩어리(lump) · 단계는 lumpLevel', () => {
    const ex = g1Exams()[0]
    const r = makeSheet(ex, g1, ab, NO_BOOST, PARAMS, seeded('g'), START).record
    expect(r.track).toBe('g1')
    const l = r.items.slice(0, 17)
    expect(l.every((it) => it.lump === 'hak_listening' && it.task === null && it.lumpLevel !== null)).toBe(true)
    expect(examCatalog([ex])[0].cells).not.toHaveProperty('L0-D1')
  })
  it('세 가정 — 낙관 > 중간 > 비관 · 한 칸의 증가는 ceiling 까지', () => {
    const [o, m, p] = ASSUMPTIONS
    expect(o.perWeek).toBeGreaterThan(m.perWeek); expect(m.perWeek).toBeGreaterThan(p.perWeek)
    let bc: Record<string, number> = {}
    for (let i = 0; i < 20; i++) bc = practiceWeek(bc, ['R4-D3', 'R4-D3'], p)
    expect(bc['R4-D3']).toBeCloseTo(p.ceiling)
    expect(practiceWeek({}, ['R2-D2'], m)['R2-D2']).toBeCloseTo(0.15)
  })
})

describe('반복 루프(v5 compose 그대로)', () => {
  const exams = kiceExams()
  const base = (assumption: RunInput['assumption'], theta: number): RunInput => ({
    criterion: suneung, exams, catalog: examCatalog(exams), params: PARAMS, ability: { theta, offsets: {} }, assumption, targetGrade: 3,
    start: START, cycles: 4, sheetEveryWeeks: 2, weeklyMinutes: 300, targetDays: 84, seed: 'loop',
  })
  const theta = thetaForScore(exams, {}, 65, PARAMS)
  const mid = runLearner(base(assumptionOf('middle'), theta))
  it('응답지 = 첫 장 + 반복 수 · 모두 ready · 결정적', () => {
    expect(mid.rounds).toHaveLength(5)
    expect(mid.rounds.every((r) => r.stage === 'ready')).toBe(true)
    expect(new Set(mid.rounds.map((r) => r.examId)).size).toBe(5)
    expect(runLearner(base(assumptionOf('middle'), theta))).toEqual(mid)
  })
  it('가리킨 칸은 목표 단계 여유 판의 칸이고 · 적중률은 0~1', () => {
    for (const r of mid.rounds) {
      for (const p of r.pointed) expect(marginCells(3, 'kice3').concat(marginCells(2, 'kice3'))).toContain(p.cell)
      if (r.precision !== null) { expect(r.precision).toBeGreaterThanOrEqual(0); expect(r.precision).toBeLessThanOrEqual(1) }
    }
  })
  it('연습 가정이 클수록 끝의 참 점수가 높다(같은 씨앗)', () => {
    const [o, p] = [runLearner(base(assumptionOf('optimistic'), theta)), runLearner(base(assumptionOf('pessimistic'), theta))]
    expect(o.endTrueScore).toBeGreaterThan(mid.endTrueScore)
    expect(mid.endTrueScore).toBeGreaterThan(p.endTrueScore)
    expect(p.endTrueScore).toBeGreaterThanOrEqual(p.startTrueScore)
    expect(mid.targetCut).toBe(gradeRange(3)[0])
  })
  it('참 칸 확률 — 연습한 칸만 오른다', () => {
    const before = trueCellRates(exams, { theta, offsets: {} }, NO_BOOST, PARAMS)
    const after = trueCellRates(exams, { theta, offsets: {} }, { byCell: { 'R4-D4': 0.5 }, transfer: 0 }, PARAMS)
    expect(after['R4-D4'].p).toBeGreaterThan(before['R4-D4'].p)
    expect(after['R2-D2'].p).toBeCloseTo(before['R2-D2'].p, 12)
  })
})

describe('경계 상황 · 묶음 요약', () => {
  const exams = kiceExams()
  const edges = runEdges({ criterion: suneung, exams, catalog: examCatalog(exams), params: PARAMS, ability: { theta: thetaForScore(exams, {}, 65, PARAMS), offsets: {} }, start: START, seed: 'edge' })
  const byId = Object.fromEntries(edges.map((e) => [e.id, e]))
  it('일곱 상황을 모두 돈다', () => {
    expect(edges.map((e) => e.id)).toEqual(['one_sheet', 'target_below', 'target_equal', 'short_period', 'past_due', 'table_empty', 'score_only'])
  })
  it('필요 수준표가 빈 등급(7등급)은 채울 칸 0 인데 목표 미도달 — 「할 말 없음」 으로 잡힌다', () => {
    expect(byId.table_empty.flags.map((f) => f.code)).toContain('empty_table')
    expect(byId.table_empty.problems.join(' ')).toContain('할 말이 없음')
  })
  it('응답지 1장뿐 — 점검이 모두 「자료 부족」 으로 남는다', () => {
    expect(byId.one_sheet.flags.some((f) => f.code === 'checkpoint_insufficient')).toBe(true)
  })
  it('기간 2주 미만 — 배분이 모자란다고 잡힌다', () => {
    expect(byId.short_period.last?.weeksAvailable).toBe(1)
    expect(byId.short_period.problems.join(' ')).toContain('2주')
  })
  it('점수만 — need_sheet · 추천 회차가 있다(문제 없음)', () => {
    expect(byId.score_only.problems).toEqual([])
  })
  it('묶음 요약 — 학습자 수 · 지표 범위 · 깃발은 학습자 수로 센다', () => {
    const learners = cohortOf(4, exams, PARAMS, [{ id: 'balanced', offsets: {} }, { id: 'vocab_weak', offsets: { V2: -0.6, _other: 0.1 } }], 2)
    expect(learners.map((l) => l.startScore)).toEqual([62.5, 67.5])
    const grid = runGrid({ criterion: suneung, exams, catalog: examCatalog(exams), params: PARAMS, profiles: [{ id: 'balanced', offsets: {} }], perBand: 2, start: START, cycles: 2, weeklyMinutes: 300, targetDays: 84, seed: 'grid', bands: ['mid'], assumptions: ['middle'] })
    expect(grid.summaries).toHaveLength(1)
    const s = grid.summaries[0]
    expect(s).toMatchObject({ criterion: 'suneung', band: 'mid', grade: 4, targetGrade: 3, learners: 2, targetCut: 70 })
    for (const k of ['hitFirst', 'hitAll', 'missRate'] as const) if (s[k] !== null) expect(s[k]).toBeLessThanOrEqual(1)
    for (const n of Object.values(s.flags)) expect(n).toBeLessThanOrEqual(2)
    expect(summarize({ criterion: 'x', band: 'mid', grade: 4, targetGrade: 3, assumption: 'middle' }, []).learners).toBe(0)
  })
})
