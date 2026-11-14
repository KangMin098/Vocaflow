// apps/web/src/lib/csat/attempts/__tests__/apply-candidate.test.ts
import { describe, expect, it } from 'vitest'

import { pickApplyCandidate, rateBand, samePassage, type ApplyPool } from '../apply-candidate'

const pool = (over: Partial<ApplyPool> = {}): ApplyPool => ({
  current: { id: '2026#34', band: 1 },
  pairs: [],
  siblings: [
    { id: '2026#34', band: 1 },
    { id: '2025#33', band: 3 },
    { id: '2024#34', band: 1 },
    { id: '2023#31', band: 0 },
  ],
  seen: new Set(),
  held: new Set(),
  eligible: () => true,
  ...over,
})

describe('rateBand', () => {
  it('정답률을 네 구간으로, 범위 밖 · 없음은 null', () => {
    expect([0.1, 0.4, 0.59, 0.6, 0.8, 1].map(rateBand)).toEqual([0, 1, 1, 2, 3, 3])
    expect([null, undefined, Number.NaN, -0.1, 1.2].map(rateBand)).toEqual([null, null, null, null, null])
  })
})

describe('samePassage', () => {
  it('같은 회차의 장문 묶음은 같은 지문', () => {
    expect(samePassage('2026#41', '2026#42')).toBe(true)
    expect(samePassage('2026#43', '2026#45')).toBe(true)
    expect(samePassage('2026#42', '2026#43')).toBe(false)
    expect(samePassage('2026#41', '2025#42')).toBe(false)
    expect(samePassage('2026#34', '2026#33')).toBe(false)
  })
})

describe('pickApplyCandidate', () => {
  it('검수된 비교 쌍이 먼저', () => {
    expect(pickApplyCandidate(pool({ pairs: ['2022#32', '2024#34'] }))).toEqual({ id: '2022#32', kind: 'pair' })
  })
  it('쌍이 없으면 같은 유형 · 같은 정답률 구간(원 문항 자신은 빼고)', () => {
    expect(pickApplyCandidate(pool())).toEqual({ id: '2024#34', kind: 'type' })
  })
  it('같은 구간이 없으면 가장 가까운 구간, 동률이면 준 순서', () => {
    expect(pickApplyCandidate(pool({ seen: new Set(['2024#34']) }))).toEqual({ id: '2023#31', kind: 'type' })
    expect(pickApplyCandidate(pool({ current: { id: '2026#34', band: 2 }, seen: new Set(['2023#31']) }))).toEqual({ id: '2025#33', kind: 'type' })
  })
  it('이미 본 문항 · 보류 문항 · 판단을 받지 않는 문항은 쌍이어도 뺀다', () => {
    expect(pickApplyCandidate(pool({ pairs: ['2022#32'], seen: new Set(['2022#32']) }))).toEqual({ id: '2024#34', kind: 'type' })
    expect(pickApplyCandidate(pool({ pairs: ['2022#32'], held: new Set(['2022#32', '2024#34']) }))).toEqual({ id: '2023#31', kind: 'type' })
    expect(pickApplyCandidate(pool({ pairs: ['H2503G1#32'], eligible: (id) => !id.startsWith('H') }))).toEqual({ id: '2024#34', kind: 'type' })
  })
  it('같은 지문의 문항은 후보가 아니다', () => {
    const p = pool({ current: { id: '2026#41', band: 1 }, pairs: ['2026#42'], siblings: [{ id: '2026#42', band: 1 }, { id: '2025#41', band: 3 }] })
    expect(pickApplyCandidate(p)).toEqual({ id: '2025#41', kind: 'type' })
  })
  it('통계가 없어도 후보는 고른다 — 통계 있는 문항이 먼저', () => {
    expect(pickApplyCandidate(pool({ siblings: [{ id: '2025#33', band: null }, { id: '2023#31', band: 0 }] }))).toEqual({ id: '2023#31', kind: 'type' })
    expect(pickApplyCandidate(pool({ current: { id: '2026#34', band: null }, siblings: [{ id: '2025#33', band: null }, { id: '2023#31', band: 0 }] }))).toEqual({ id: '2025#33', kind: 'type' })
  })
  it('남은 후보가 없으면 null', () => {
    expect(pickApplyCandidate(pool({ seen: new Set(['2025#33', '2024#34', '2023#31']) }))).toBeNull()
  })
})
