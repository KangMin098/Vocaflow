// apps/web/src/lib/csat/map/v4/__tests__/past-item-load.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { ItemAnswer } from '../../../attempts/item-answer'
import type { AsIsSession } from '../as-is'
import { composePastItems, evidenceSessions } from '../past-item-load'

const session = (id: string, examId: string, over: Partial<AsIsSession> = {}): AsIsSession => ({ id, examId, examLabel: examId, takenAt: '2026-11-01', enteredAt: '2026-11-01T05:00:00Z', raw: 80, grade: 2, diagnosable: true, examReady: false, mode: 'live', ...over })
const answer = (itemRef: string, isCorrect: boolean): ItemAnswer => ({ attemptId: itemRef, itemRef, phase: 'practice', isCorrect, choice: 1, evidenceSentence: null, evidenceMatch: null, origin: 'app', src: null, answeredAt: '2026-11-03T05:00:00Z' })
const typeOf = new Map<string, string | null>([['2025#31', 'R-BLANK'], ['2025#20', 'R-CLAIM'], ['2024#31', 'R-BLANK'], ['H2609G2#31', 'R-BLANK'], ['HELD#31', 'R-BLANK']])

describe('근거로 쓸 시험 기록', () => {
  it('진단 반영 전 회차도 쓴다 — 다시 푼 기출 · 입력 신뢰도 미달 · 보류 시험은 뺀다', () => {
    const ss = [session('a', '2025'), session('b', '2024', { mode: 'retake' }), session('c', '2023', { diagnosable: false }), session('d', 'HELD'), session('e', '2022', { examReady: true })]
    expect(evidenceSessions(ss, new Set(['HELD'])).map((s) => s.id)).toEqual(['a', 'e'])
  })
})

describe('두 출처 합치기', () => {
  const base = { typeOf, passageOf: { '2025#31': 'px' }, heldExams: new Set(['HELD']) }
  it('시험 답안은 독해 문항만 · 정오가 있는 것만, 풀이 시각은 그 기록의 입력 시각', () => {
    const out = composePastItems({ ...base, answers: [], sessions: [session('a', '2025')], responses: [
      { session_id: 'a', item_no: 5, is_correct: false }, { session_id: 'a', item_no: 31, is_correct: false }, { session_id: 'a', item_no: 20, is_correct: null }, { session_id: 'zz', item_no: 31, is_correct: false },
    ] })
    expect(out).toEqual([{ itemRef: '2025#31', typeId: 'R-BLANK', passageKey: 'px', isCorrect: false, answeredAt: '2026-11-01T05:00:00Z', source: 'exam_response', points: null }])
  })
  it('보류 시험의 문항은 문항 풀이 · 시험 답안 어느 쪽에서도 근거가 아니다', () => {
    const out = composePastItems({ ...base, answers: [answer('HELD#31', false), answer('2024#31', true)], sessions: [session('d', 'HELD')], responses: [{ session_id: 'd', item_no: 31, is_correct: false }] })
    expect(out.map((o) => o.itemRef)).toEqual(['2024#31'])
    expect(out[0]).toMatchObject({ source: 'item_answer', typeId: 'R-BLANK', passageKey: null })
  })
  it('정답표 배점을 붙인다 — 모르면 null', () => {
    const out = composePastItems({ ...base, pointsOf: new Map([['2025#31', 3]]), answers: [answer('2024#31', false)], sessions: [session('a', '2025')], responses: [{ session_id: 'a', item_no: 31, is_correct: false }] })
    expect(out.map((o) => [o.itemRef, o.points])).toEqual([['2024#31', null], ['2025#31', 3]])
  })
  it('유형을 모르는 문항은 유형 없이 싣는다(귀속은 판정 쪽에서 빠진다)', () => {
    const out = composePastItems({ ...base, answers: [answer('2019#22', true)], sessions: [], responses: [] })
    expect(out[0].typeId).toBeNull()
  })
})
