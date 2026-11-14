// apps/web/src/lib/csat/map/__tests__/metrics.test.ts
// B11 — 학습지도 도달 지표(순수): 남은 점수 · 회수한 배점 · 재평가 변화 · 상태 분포. 합성 제외 · 문항 수 병기 · 분모 0 은 null.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { computeMapMetrics, type MetricExam, type MetricFact, type MetricLearner } from '../metrics'

const TASKS = { 'R-TOPIC': 'r.central_meaning', 'R-BLANK': 'e.evidence_location' }
const fact = (itemRef: string, typeId: string | null, isCorrect: boolean, answeredAt: string, points: number | null = 2): MetricFact => ({ itemRef, typeId, isCorrect, answeredAt, points })
const exam = (id: string, examId: string, takenAt: string, raw: number | null): MetricExam => ({ id, examId, takenAt, enteredAt: `${takenAt}T09:00:00.000Z`, raw })
const learner = (userId: string, over: Partial<MetricLearner> = {}): MetricLearner => ({ userId, synthetic: false, goal: null, exams: [], facts: [], ...over })
const run = (learners: MetricLearner[], includeSynthetic = false) => computeMapMetrics({ learners, taskOfType: TASKS, includeSynthetic })

describe('학습지도 지표', () => {
  it('아무도 없으면 수는 0, 중앙값은 null(0 이 아니다)', () => {
    const m = run([])
    expect(m.learners).toEqual({ counted: 0, excludedSynthetic: 0 })
    expect(m.goalGap.medianRemaining).toBeNull()
    expect(m.recovered).toEqual({ points: 0, opportunities: 0, correct: 0, unknownPoints: 0, learners: 0, types: 0 })
    expect(m.reassess).toEqual({ learners: 0, samePaper: 0, byTask: {} })
  })
  it('합성 계정은 빼고 뺀 수를 알린다(포함 옵션은 배선 확인용)', () => {
    const ls = [learner('a', { goal: 90, exams: [exam('s1', '2025', '2026-10-01', 80)] }), learner('syn', { synthetic: true, goal: 90, exams: [exam('s2', '2025', '2026-10-01', 50)] })]
    expect(run(ls).learners).toEqual({ counted: 1, excludedSynthetic: 1 })
    expect(run(ls).goalGap).toMatchObject({ learners: 1, medianRemaining: 10 })
    expect(run(ls, true).goalGap).toMatchObject({ learners: 2, medianRemaining: 25 })
  })
  it('남은 점수 — 가장 최근 실제 응시 기준 · 목표를 넘으면 0 · 목표만/기록만 있는 학습자는 따로 센다', () => {
    const m = run([
      learner('a', { goal: 90, exams: [exam('s1', '2025', '2026-10-01', 70), exam('s2', 'M2706', '2026-11-14', 92)] }),
      learner('b', { goal: 80, exams: [exam('s3', '2025', '2026-10-01', 60)] }),
      learner('c', { goal: 85 }),
      learner('d', { exams: [exam('s4', '2025', '2026-10-01', 60)] }),
      learner('e', { goal: 85, exams: [exam('s5', '2025', '2026-10-01', null)] }),
    ])
    expect(m.goalGap).toEqual({ learners: 2, withGoalOnly: 2, withRecordOnly: 1, medianRemaining: 10, reached: 1 })
  })
  it('회수한 배점 — 전에 틀린 유형의, 그 뒤 처음 본 문항에서 맞힌 배점', () => {
    const m = run([learner('a', { facts: [
      fact('2025#20', 'R-TOPIC', false, '2026-10-01T09:00:00.000Z'),
      fact('2025#21', 'R-TOPIC', true, '2026-10-01T09:00:00.000Z', 3), // 같은 시각(같은 회차) — 「그 뒤」가 아니다
      fact('M2609#20', 'R-TOPIC', true, '2026-10-05T00:00:00.000Z', 3), // 회수
      fact('M2609#20', 'R-TOPIC', false, '2026-10-06T00:00:00.000Z', 3), // 같은 문항의 뒤 풀이 — 처음 본 것이 아니다
      fact('M2606#20', 'R-TOPIC', false, '2026-10-07T00:00:00.000Z'), // 기회였지만 틀림
      fact('M2606#22', 'R-TOPIC', true, '2026-10-08T00:00:00.000Z', null), // 맞혔지만 배점 모름
      fact('M2606#31', 'R-BLANK', true, '2026-10-08T00:00:00.000Z', 3), // 틀린 적 없는 유형
      fact('M2606#40', null, true, '2026-10-09T00:00:00.000Z', 2), // 유형 모름
    ] })])
    expect(m.recovered).toEqual({ points: 3, opportunities: 3, correct: 2, unknownPoints: 1, learners: 1, types: 1 })
  })
  it('재평가 변화 — 최근 두 응시에서 두 시험 모두 문항이 있는 항목만, 학습자 전체로 더한다', () => {
    const a1 = exam('s1', '2025', '2026-10-01', 70)
    const a2 = exam('s2', 'M2706', '2026-11-14', 80)
    const rows = (e: MetricExam, typeId: string, marks: boolean[], from: number) => marks.map((ok, i) => fact(`${e.examId}#${from + i}`, typeId, ok, e.enteredAt))
    const m = run([
      learner('a', { exams: [a2, a1], facts: [...rows(a1, 'R-TOPIC', [false, false, true], 20), ...rows(a2, 'R-TOPIC', [true, true], 20), ...rows(a1, 'R-BLANK', [true], 31)] }),
      learner('b', { exams: [a1, a2], facts: [...rows(a1, 'R-TOPIC', [true], 20), ...rows(a2, 'R-TOPIC', [false], 20)] }),
      learner('c', { exams: [a1], facts: rows(a1, 'R-TOPIC', [true], 20) }),
    ])
    expect(m.reassess.learners).toBe(2)
    expect(m.reassess.samePaper).toBe(0)
    expect(m.reassess.byTask).toEqual({ 'r.central_meaning': { before: { items: 4, correct: 2 }, after: { items: 3, correct: 2 }, learners: 2 } })
  })
  it('상태 분포 — 받은 상태를 세기만 한다', () => {
    const m = run([
      learner('a', { taskStatus: { 'r.central_meaning': 'verified_need', 'e.evidence_location': 'unverified' } }),
      learner('b', { taskStatus: { 'r.central_meaning': 'verified_need' } }),
      learner('c'),
    ])
    expect(m.status).toEqual({ learners: 2, byTask: { 'r.central_meaning': { verified_need: 2 }, 'e.evidence_location': { unverified: 1 } } })
  })
  it('조회 스크립트가 Node 로 그대로 불러 쓸 수 있게 다른 모듈을 들이지 않는다', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../metrics.ts'), 'utf8')
    expect(src).not.toMatch(/^import /m)
  })
})
