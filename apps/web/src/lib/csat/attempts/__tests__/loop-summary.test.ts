// apps/web/src/lib/csat/attempts/__tests__/loop-summary.test.ts
import { describe, expect, it } from 'vitest'

import { formatRecheckDay, loopSummary, recheckDate, recheckIntervalDays } from '../loop-summary'

const NOW = new Date(2026, 10, 22, 9, 0, 0) // 2026-11-22(일)

describe('재확인 간격(설계서 §3-4)', () => {
  it('틀림 1 · 맞았으나 불일치 3 · 근거 미확인 3 · 맞고 일치 7', () => {
    expect(recheckIntervalDays({ isCorrect: false, evidenceMatch: true })).toBe(1)
    expect(recheckIntervalDays({ isCorrect: true, evidenceMatch: false })).toBe(3)
    expect(recheckIntervalDays({ isCorrect: true, evidenceMatch: null })).toBe(3)
    expect(recheckIntervalDays({ isCorrect: true, evidenceMatch: true })).toBe(7)
  })
  it('날짜는 주입한 now 에서 센다 · 달 넘김', () => {
    expect(formatRecheckDay(recheckDate({ isCorrect: false, evidenceMatch: null }, NOW))).toBe('11월 23일(월)')
    expect(formatRecheckDay(recheckDate({ isCorrect: true, evidenceMatch: true }, new Date(2026, 10, 28)))).toBe('12월 5일(토)')
  })
})

describe('loopSummary', () => {
  it('틀렸을 때 네 줄이 다 찬다', () => {
    const s = loopSummary({ outcome: { isCorrect: false, evidenceMatch: false, choice: 2 }, temptingLine: '**본문 낱말**을 그대로 옮겼다', answerSentences: [6, 2], criterion: ' 기준 문장 ', now: NOW })
    expect(s.why).toEqual({ choice: 2, correct: false, line: '본문 낱말을 그대로 옮겼다' })
    expect(s.where).toBe('3 · 7번째 문장')
    expect(s.criterion).toBe('기준 문장')
    expect(s.recheck).toEqual({ days: 1, date: '11월 23일(월)' })
  })
  it('건너뛰고 자료가 없으면 모두 빈 상태', () => {
    const s = loopSummary({ outcome: null, temptingLine: null, answerSentences: [], criterion: null, now: NOW })
    expect(s).toEqual({ why: null, where: null, criterion: null, recheck: null })
  })
  it('맞혔으면 끌린 까닭 줄을 싣지 않는다', () => {
    const s = loopSummary({ outcome: { isCorrect: true, evidenceMatch: true, choice: 3 }, temptingLine: 'x', answerSentences: [1], criterion: null, now: NOW })
    expect(s.why?.line).toBeNull()
    expect(s.recheck?.days).toBe(7)
  })
})
