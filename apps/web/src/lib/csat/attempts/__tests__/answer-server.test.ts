// apps/web/src/lib/csat/attempts/__tests__/answer-server.test.ts
//
// 가장 많이 고른 오답 — 번호 하나만 나온다. 동률 · 통계 없음 · 정답 불일치면 없다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/csat/embargo-gate', () => ({ canRevealSession: async () => true }))

import { mainDistractorOf, pickMainDistractor } from '../answer-server'

type Row = { choice_rates: unknown; answer: number | null }
const db = (rows: Row[] | null, error: unknown = null) => {
  const q = { select: () => q, eq: () => q, limit: async () => ({ data: rows, error }) }
  return { from: () => q } as never
}

describe('pickMainDistractor', () => {
  it('정답을 뺀 최댓값의 번호', () => {
    expect(pickMainDistractor([0.18, 0.26, 0.08, 0.27, 0.22], 4)).toBe(2)
    expect(pickMainDistractor(['0.05', '0.10', '0.70', '0.05', '0.11'], 3)).toBe(5)
  })
  it('동률 · 전부 0 · 모양 이상은 null', () => {
    expect(pickMainDistractor([0.08, 0.08, 0.05, 0.03, 0.76], 5)).toBeNull()
    expect(pickMainDistractor([0, 0, 1, 0, 0], 3)).toBeNull()
    expect(pickMainDistractor([0.5, 0.5], 1)).toBeNull()
    expect(pickMainDistractor(null, 1)).toBeNull()
  })
})

describe('mainDistractorOf', () => {
  it('검증된 통계에서 번호만 돌려준다', async () => {
    expect(await mainDistractorOf(db([{ choice_rates: [0.18, 0.26, 0.08, 0.27, 0.22], answer: 4 }]), '2024#34', 4)).toBe(2)
  })
  it('통계가 없거나 조회 실패 · 통계의 정답이 분석과 다르면 null', async () => {
    expect(await mainDistractorOf(db([]), '2024#34', 4)).toBeNull()
    expect(await mainDistractorOf(db(null, { code: 'XX' }), '2024#34', 4)).toBeNull()
    expect(await mainDistractorOf(db([{ choice_rates: [0.18, 0.26, 0.08, 0.27, 0.22], answer: 1 }]), '2024#34', 4)).toBeNull()
    expect(await mainDistractorOf(db([{ choice_rates: [0.18, 0.26, 0.08, 0.27, 0.22], answer: 4 }]), '2024#34', null)).toBeNull()
  })
})
