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
    // 후보 문항이 없으면 원 문항 재풀이 링크를 만들지 않는다
    expect(due.every((d) => d.href === null)).toBe(true)
  })
})

describe('recheckToday — 재확인 문항 고르기', () => {
  const NOW2 = new Date('2026-11-22T09:00:00Z')
  const types: Record<string, string> = {
    '2025#31': 'T1', '2024#31': 'T1', '2023#31': 'T1', '2022#31': 'T1', 'H2405G3#31': 'T1',
    '2025#20': 'T2', '2024#20': 'T2',
    '2025#35': 'T3',
  }
  const pool = Object.keys(types)
  const typeOf = (r: string) => types[r]

  it('같은 유형의 다른 평가원 문항 · src 는 원 문항 · 학평 제외 · 아직 판단 안 한 것 우선 · 겹치지 않게', () => {
    const xs = [
      a('2025#31', 'practice', false, '2026-11-01T00:00:00Z'),
      a('2024#31', 'practice', false, '2026-11-02T00:00:00Z'),
      a('2022#31', 'practice', true, '2026-11-01T00:00:00Z', { evidenceMatch: true }),
    ]
    const due = recheckToday(xs, typeOf, NOW2, pool)
    const byRef = Object.fromEntries(due.map((d) => [d.itemRef, d.href]))
    // 판단 안 한 T1 평가원 문항은 2023#31 하나 → 가장 오래 밀린 2025#31 이 먼저 받는다
    expect(byRef['2025#31']).toBe('/csat/item/2023-31?phase=delayed&src=2025-31')
    // 다음은 이미 판단한 문항으로 물러난다(원 문항 · 학평 H2405 아님)
    expect(byRef['2024#31']).toMatch(/^\/csat\/item\/20(22|25)-31\?phase=delayed&src=2024-31$/)
    for (const h of Object.values(byRef)) expect(h).not.toContain('H2405')
  })

  it('결정적 — 같은 입력이면 같은 링크', () => {
    const xs = [a('2025#20', 'practice', false, '2026-11-01T00:00:00Z')]
    expect(recheckToday(xs, typeOf, NOW2, [...pool].reverse())).toEqual(recheckToday(xs, typeOf, NOW2, pool))
    expect(recheckToday(xs, typeOf, NOW2, pool)[0].href).toBe('/csat/item/2024-20?phase=delayed&src=2025-20')
  })

  it('같은 유형의 다른 문항이 없으면 href 없음', () => {
    const due = recheckToday([a('2025#35', 'practice', false, '2026-11-01T00:00:00Z')], typeOf, NOW2, pool)
    expect(due).toHaveLength(1)
    expect(due[0].href).toBeNull()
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
