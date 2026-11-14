// apps/web/src/lib/csat/map/__tests__/changes.test.ts
// B8 — 달라진 것: 이전 시험 → 이번 시험 · 다시 확인 · 적용을 항목별 문항 수로만. 재평가용 회차 고르기.

import { describe, expect, it } from 'vitest'

import { changeBits, hasChanges, mapChangesOf, pickReassessExam, type ChangeItem, type ChangeSession } from '../changes'
import { asIsMap } from '../v4/as-is'
import { evidenceTypesOfTask } from '../v4/definition'
import { nodeLine } from '../v62/node-line'

const R5 = 'r.central_meaning'
const E2 = 'e.evidence_location'
const T5 = evidenceTypesOfTask(R5)[0]
const T2 = evidenceTypesOfTask(E2)[0]

const session = (id: string, examId: string, takenAt: string, raw: number | null = 80): ChangeSession => ({ id, examId, examLabel: `${examId} 시험`, takenAt, enteredAt: `${takenAt}T09:00:00.000Z`, raw })
const exam = (s: ChangeSession, typeId: string | null, marks: boolean[], from = 18): ChangeItem[] =>
  marks.map((ok, i) => ({ itemRef: `${s.examId}#${from + i}`, typeId, isCorrect: ok, answeredAt: s.enteredAt, source: 'exam_response' as const }))

describe('mapChangesOf — 이전 시험 → 이번 시험', () => {
  const a = session('s1', '2025', '2026-10-01')
  const b = session('s2', 'M2706', '2026-11-14', 72)

  it('유형 대응표가 있는 유형은 그 항목으로 모인다(픽스처 전제)', () => {
    expect(T5).toBeTruthy()
    expect(T2).toBeTruthy()
  })
  it('가장 최근 두 기록을 항목별 문항 수로 나란히 — 5문항 미만이면 이르다', () => {
    const c = mapChangesOf({ sessions: [b, a], items: [...exam(a, T5, [false, false, true]), ...exam(b, T5, [true, true, false, true]), ...exam(a, T2, [true], 30), ...exam(b, T2, [false], 30)], answers: [] })
    expect(c.exams).toEqual({ prev: { label: '2025 시험', takenAt: '2026-10-01', raw: 80 }, latest: { label: 'M2706 시험', takenAt: '2026-11-14', raw: 72 }, samePaper: false })
    expect(c.byTask[R5].exam).toEqual({ before: { items: 3, correct: 1 }, after: { items: 4, correct: 3 }, early: true })
    expect(c.byTask[E2].exam).toEqual({ before: { items: 1, correct: 1 }, after: { items: 1, correct: 0 }, early: true })
  })
  it('두 쪽 모두 5문항 이상이면 이르다고 하지 않는다', () => {
    const c = mapChangesOf({ sessions: [a, b], items: [...exam(a, T5, [true, false, true, false, true]), ...exam(b, T5, [true, true, true, true, false])], answers: [] })
    expect(c.byTask[R5].exam?.early).toBe(false)
  })
  it('한쪽에만 문항이 있는 항목 · 대응표에 없는 유형은 싣지 않는다', () => {
    const c = mapChangesOf({ sessions: [a, b], items: [...exam(a, T5, [true]), ...exam(b, T2, [true], 30), ...exam(a, 'X-none', [true], 40), ...exam(b, 'X-none', [true], 40), ...exam(a, null, [true], 44), ...exam(b, null, [true], 44)], answers: [] })
    expect(c.exams).not.toBeNull()
    expect(c.byTask).toEqual({})
  })
  it('기록이 하나뿐이면 비교하지 않는다 · 근거에 답안이 없는 기록(보류 · 다시 푼 기출)은 세지 않는다', () => {
    expect(mapChangesOf({ sessions: [a], items: exam(a, T5, [true]), answers: [] }).exams).toBeNull()
    // b 는 근거 목록에 답안이 없다 → 비교 상대가 아니다
    const c = mapChangesOf({ sessions: [a, b], items: exam(a, T5, [true]), answers: [] })
    expect(c.exams).toBeNull()
    expect(hasChanges(c)).toBe(false)
  })
  it('세 번 이상이면 마지막 둘만', () => {
    const z = session('s0', '2024', '2026-09-01', 60)
    const c = mapChangesOf({ sessions: [z, a, b], items: [...exam(z, T5, [false]), ...exam(a, T5, [true]), ...exam(b, T5, [true])], answers: [] })
    expect(c.exams?.prev.label).toBe('2025 시험')
  })
  it('같은 시험지를 두 번 넣었으면 입력 시각으로 가르고 같은 시험지라고 알린다', () => {
    const again: ChangeSession = { ...a, id: 's9', takenAt: '2026-11-01', enteredAt: '2026-11-01T09:00:00.000Z' }
    const c = mapChangesOf({ sessions: [a, again], items: [...exam(a, T5, [false, false]), ...exam(again, T5, [true, true])], answers: [] })
    expect(c.exams?.samePaper).toBe(true)
    expect(c.byTask[R5].exam).toMatchObject({ before: { items: 2, correct: 0 }, after: { items: 2, correct: 2 } })
  })
})

describe('mapChangesOf — 다시 확인 · 적용', () => {
  const items: ChangeItem[] = [
    { itemRef: 'M2609#22', typeId: T5, isCorrect: true, answeredAt: '2026-11-10T00:00:00.000Z', source: 'item_answer' },
    { itemRef: 'M2606#23', typeId: T5, isCorrect: false, answeredAt: '2026-11-11T00:00:00.000Z', source: 'item_answer' },
    { itemRef: 'M2609#31', typeId: T2, isCorrect: true, answeredAt: '2026-11-12T00:00:00.000Z', source: 'item_answer' },
  ]
  it('단계별로 항목에 모으고 처음 풀이(practice)는 세지 않는다', () => {
    const c = mapChangesOf({ sessions: [], items, answers: [
      { itemRef: 'M2609#22', phase: 'delayed', isCorrect: true },
      { itemRef: 'M2606#23', phase: 'delayed', isCorrect: false },
      { itemRef: 'M2609#31', phase: 'transfer', isCorrect: true },
      { itemRef: '2025#20', phase: 'practice', isCorrect: false },
    ] })
    expect(c.recheck).toEqual({ items: 2, correct: 1 })
    expect(c.apply).toEqual({ items: 1, correct: 1 })
    expect(c.byTask[R5]).toEqual({ recheck: { items: 2, correct: 1 } })
    expect(c.byTask[E2]).toEqual({ apply: { items: 1, correct: 1 } })
    expect(hasChanges(c)).toBe(true)
  })
  it('유형을 모르는 문항은 합계에만 든다', () => {
    const c = mapChangesOf({ sessions: [], items: [], answers: [{ itemRef: 'M2609#40', phase: 'delayed', isCorrect: true }] })
    expect(c.recheck).toEqual({ items: 1, correct: 1 })
    expect(c.byTask).toEqual({})
  })
})

describe('changeBits · 노드 한 줄', () => {
  it('있는 것만 문항 수로 — 이른 비교는 그렇다고 적는다', () => {
    expect(changeBits(null)).toEqual([])
    expect(changeBits({ exam: { before: { items: 3, correct: 1 }, after: { items: 4, correct: 3 }, early: true }, recheck: { items: 2, correct: 2 } })).toEqual([
      '이전 시험 3문항 중 1 → 이번 시험 4문항 중 3 맞음(아직 판단하기 이릅니다)',
      '다시 확인 2문항 중 2 맞음',
    ])
    expect(changeBits({ exam: { before: { items: 5, correct: 1 }, after: { items: 5, correct: 3 }, early: false } })[0]).not.toContain('이릅니다')
  })
  it('노드의 전체 글 끝에 붙고 상태 · 짧은 줄은 그대로다', () => {
    const asIs = asIsMap({ asOf: '2026-11-14T00:00:00.000Z', sessions: [], axisProxy: null, checks: [], attempts: [] })
    const base = nodeLine(R5, asIs, '아직 푼 문항이 없어요')
    const line = nodeLine(R5, asIs, '아직 푼 문항이 없어요', null, { recheck: { items: 2, correct: 1 } })
    expect(line.text).toBe(`${base.text} · 다시 확인 2문항 중 1 맞음`)
    expect(line.short).toBe(base.short)
    expect(line.state).toBe(base.state)
  })
})

describe('pickReassessExam — 남겨 둔 회차 가운데 손대지 않은 것', () => {
  const reserved = [{ id: '2026', label: '2026학년도 수능', held: 202511 }, { id: 'M2706', label: '2027학년도 6월 모의평가', held: 202606 }]
  it('오래된 회차부터 내민다(최근 회차를 남긴다)', () => {
    expect(pickReassessExam(reserved, new Set(), [])).toEqual({ id: '2026', label: '2026학년도 수능' })
  })
  it('응시한 회차 · 문항을 풀었거나 해설을 연 회차는 뺀다', () => {
    expect(pickReassessExam(reserved, new Set(['2026']), [])).toEqual({ id: 'M2706', label: '2027학년도 6월 모의평가' })
    expect(pickReassessExam(reserved, new Set(), ['2026#31'])).toEqual({ id: 'M2706', label: '2027학년도 6월 모의평가' })
    expect(pickReassessExam(reserved, new Set(['M2706']), ['2026#18'])).toBeNull()
  })
})
