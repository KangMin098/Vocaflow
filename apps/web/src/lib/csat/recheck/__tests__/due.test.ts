// apps/web/src/lib/csat/recheck/__tests__/due.test.ts
import { describe, expect, it } from 'vitest'

import type { ItemAnswer } from '../../attempts/item-answer'
import { interleaveByType, recheckDueOf, recheckToday, recheckTrail } from '../due'

const NOW = new Date('2026-11-22T09:00:00Z')
let n = 0
const a = (itemRef: string, phase: ItemAnswer['phase'], isCorrect: boolean, answeredAt: string, extra: Partial<ItemAnswer> = {}): ItemAnswer => ({
  attemptId: `a${n++}`, itemRef, phase, isCorrect, choice: 1, evidenceSentence: null, evidenceMatch: null, origin: 'app', src: null, answeredAt, ...extra,
})

describe('recheckDueOf', () => {
  it('틀림 1일 · 근거 불일치 3일 · 일치 7일', () => {
    const t0 = '2026-11-10T00:00:00Z'
    expect(recheckDueOf('X#1', [a('X#1', 'practice', false, t0)])).toEqual({ dueAt: Date.parse('2026-11-11T00:00:00Z'), reason: 'wrong' })
    expect(recheckDueOf('X#1', [a('X#1', 'practice', true, t0, { evidenceMatch: false })])?.reason).toBe('evidence')
    expect(recheckDueOf('X#1', [a('X#1', 'practice', true, t0, { evidenceMatch: false })])?.dueAt).toBe(Date.parse('2026-11-13T00:00:00Z'))
    expect(recheckDueOf('X#1', [a('X#1', 'practice', true, t0, { evidenceMatch: true })])?.dueAt).toBe(Date.parse('2026-11-17T00:00:00Z'))
  })
  it('재확인 맞힘이면 빠지고, 틀림이면 그 뒤 1일', () => {
    const p = a('X#1', 'practice', false, '2026-11-10T00:00:00Z')
    expect(recheckDueOf('X#1', [p, a('X#1', 'delayed', true, '2026-11-12T00:00:00Z', { src: 'X#1' })])).toBeNull()
    expect(recheckDueOf('X#1', [p, a('X#1', 'delayed', false, '2026-11-21T12:00:00Z', { src: 'X#1' })])?.dueAt).toBe(Date.parse('2026-11-22T12:00:00Z'))
  })
  it('시도 없음은 null', () => expect(recheckDueOf('X#9', [])).toBeNull())
})

describe('interleaveByType', () => {
  it('같은 유형이 이어지지 않게 섞는다', () => {
    const xs = ['A', 'A', 'A', 'B', 'B', 'C'].map((typeId, i) => ({ typeId, i }))
    const out = interleaveByType(xs)
    expect(out).toHaveLength(6)
    for (let i = 1; i < out.length; i++) expect(out[i].typeId).not.toBe(out[i - 1].typeId)
  })
  it('한 유형뿐이면 그대로 잇는다', () => {
    expect(interleaveByType([{ typeId: 'A' }, { typeId: 'A' }])).toHaveLength(2)
  })
})

describe('recheckToday', () => {
  it('오늘 이하만 · 링크는 phase=delayed · 유형 섞음', () => {
    const types: Record<string, string> = { 'X#1': 'T1', 'X#2': 'T1', 'X#3': 'T2', 'X#4': 'T1' }
    const xs = [
      a('X#1', 'practice', false, '2026-11-01T00:00:00Z'),
      a('X#2', 'practice', false, '2026-11-02T00:00:00Z'),
      a('X#3', 'practice', false, '2026-11-03T00:00:00Z'),
      a('X#4', 'practice', true, '2026-11-20T00:00:00Z', { evidenceMatch: true }), // 7일 뒤 → 아직
    ]
    const due = recheckToday(xs, (r) => types[r], NOW)
    expect(due.map((d) => d.itemRef)).toEqual(['X#1', 'X#3', 'X#2'])
    expect(due[0].href).toBe('/csat/item/X-1?phase=delayed')
  })
})

describe('recheckTrail', () => {
  it('재확인만 시각 순으로', () => {
    const xs = [
      a('Y#2', 'delayed', true, '2026-11-15T00:00:00Z', { src: 'X#2' }),
      a('X#1', 'practice', false, '2026-11-01T00:00:00Z'),
      a('Y#1', 'delayed', false, '2026-11-12T00:00:00Z', { src: 'X#1' }),
    ]
    expect(recheckTrail(xs)).toEqual([
      { itemRef: 'X#1', correct: false, at: '2026-11-12T00:00:00Z' },
      { itemRef: 'X#2', correct: true, at: '2026-11-15T00:00:00Z' },
    ])
  })
})
