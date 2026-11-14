// apps/web/src/lib/csat/attempts/__tests__/item-answer.test.ts
import { describe, expect, it } from 'vitest'

import type { ExposureRow } from '../../bridge/exposure-consumer'
import { itemStateOf, nextReviewAt, parseItemAnswerResponse, type ItemAnswer } from '../item-answer'

const NOW = new Date('2026-11-14T12:00:00Z')
const a = (p: Partial<ItemAnswer>): ItemAnswer => ({
  attemptId: '1', itemRef: '2026#34', phase: 'practice', isCorrect: false, choice: 2, evidenceSentence: 3,
  evidenceMatch: null, origin: 'app', src: null, answeredAt: '2026-11-10T00:00:00Z', ...p,
})
const ex = (itemRef: string, receivedAt: string): ExposureRow => ({ itemRef, kind: 'answer_direct', source: 'theater', receivedAt, clockSuspect: false, analysisVersion: null })

describe('itemStateOf', () => {
  it('기록이 없으면 풀지 않음, 노출만 있으면 해설 먼저', () => {
    expect(itemStateOf('2026#34', [], [], NOW)).toBe('unattempted')
    expect(itemStateOf('2026#34', [], [ex('2026#34', '2026-11-09T00:00:00Z')], NOW)).toBe('viewed_first')
  })
  it('틀림 → 시도 뒤 노출이면 대조함', () => {
    expect(itemStateOf('2026#34', [a({})], [], NOW)).toBe('wrong_uncontrasted')
    expect(itemStateOf('2026#34', [a({})], [ex('2026#34', '2026-11-10T00:01:00Z')], NOW)).toBe('contrasted')
  })
  it('맞힘 · 적용 · 재확인 통과', () => {
    expect(itemStateOf('2026#34', [a({ isCorrect: true })], [], NOW)).toBe('correct')
    const t = a({ attemptId: '2', itemRef: '2025#33', phase: 'transfer', src: '2026#34', answeredAt: '2026-11-10T00:05:00Z' })
    expect(itemStateOf('2026#34', [a({}), t], [], NOW)).toBe('applied')
    const d = a({ attemptId: '3', itemRef: '2024#31', phase: 'delayed', src: '2026#34', isCorrect: true, answeredAt: '2026-11-12T00:00:00Z' })
    expect(itemStateOf('2026#34', [a({}), t, d], [], NOW)).toBe('delayed_passed')
  })
  it('주입한 now 이후의 기록은 보지 않는다', () => {
    expect(itemStateOf('2026#34', [a({ answeredAt: '2026-11-20T00:00:00Z' })], [], NOW)).toBe('unattempted')
  })
})

describe('nextReviewAt', () => {
  it('틀림 1일 · 근거 불일치 3일 · 근거 일치 7일', () => {
    expect(nextReviewAt('2026#34', [a({})])).toBe('2026-11-11T00:00:00.000Z')
    expect(nextReviewAt('2026#34', [a({ isCorrect: true, evidenceMatch: false })])).toBe('2026-11-13T00:00:00.000Z')
    expect(nextReviewAt('2026#34', [a({ isCorrect: true, evidenceMatch: true })])).toBe('2026-11-17T00:00:00.000Z')
    expect(nextReviewAt('2026#34', [])).toBeNull()
  })
})

describe('parseItemAnswerResponse', () => {
  it('모양이 어긋나면 null', () => {
    expect(parseItemAnswerResponse({ choice: 6, origin: 'app' })).toBeNull()
    expect(parseItemAnswerResponse({ choice: 3, origin: 'web' })).toBeNull()
    expect(parseItemAnswerResponse({ choice: 3, origin: 'exam', evidenceSentence: null, dxSession: null })?.origin).toBe('exam')
  })
})
