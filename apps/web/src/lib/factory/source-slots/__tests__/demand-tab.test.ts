// apps/web/src/lib/factory/source-slots/__tests__/demand-tab.test.ts
import { describe, expect, it } from 'vitest'
import { neededPassRate } from '../definition'
import { DEMAND_SLACK, demandCell, demandGrid, demandTerm, planStatus } from '../demand-tab'
import type { DemandSource } from '../demand-sources'

const src = (p: Partial<DemandSource>): DemandSource => ({
  id: 'x', name: 'x', kind: 'series', books: 2, passagesPerBook: 10, itemsPerBook: 10,
  bands: ['hak1'], types: ['topic', 'claim'], genres: null, reuseWithOthers: null, evidence: [], ...p,
})
const mix = { cells: { g1: { c1: { 'R-TOPIC': 1 }, c2: { 'R-TOPIC': 2 } } } }

describe('수요 탭 계산식', () => {
  it('시리즈 항 = 권 × 판 1 × 권당 지문 ÷ (띠 × 유형) · 자리 밖 0 · 미정 null', () => {
    expect(demandTerm(src({}), 'hak1', 'topic')).toEqual({ base: 10, text: '2권 × 판 1 × 10지문 × 1/2(고르게 나눔)' })
    expect(demandTerm(src({}), 'top', 'topic').base).toBe(0)
    expect(demandTerm(src({ passagesPerBook: null }), 'hak1', 'topic')).toEqual({ base: null, text: '계획 미정(권당 지문)' })
  })
  it('학습지도 항 = 칸 × 2권 × 16', () => {
    expect(demandTerm(src({ kind: 'map', types: 'all' }), 'hak1', 'topic', mix)).toEqual({ base: 64, text: '칸 2 × 2권 × 16지문' })
  })
  it('필요 = Σ ÷ 통과율 × 여유 1.2(올림) · shared 는 최댓값 · 미정은 빼고 이름을 남김', () => {
    const sources = [src({ id: 'a' }), src({ id: 'b', books: 4 }), src({ id: 'c', books: null })]
    const p = neededPassRate('topic')
    const c = demandCell(sources, 'hak1', 'topic')
    expect(c.sum).toBe(30)
    expect(c.needed).toBe(Math.ceil((30 / p.rate) * DEMAND_SLACK))
    expect(c.unset).toEqual(['c'])
    expect(c.formula).toMatch(/^Σ 30 ÷ 겹쳐 쓰기 1 ÷ 통과율 \d+%.* × 여유 1\.2 = /)
    expect(demandCell(sources, 'hak1', 'topic', { reuse: 'shared' }).sum).toBe(20)
    expect(demandCell(sources, 'top', 'topic')).toMatchObject({ needed: 0, formula: '필요 없음' })
  })
  it('격자 합 · 상태(학습지도 확정 · DB 제안 · 코드 값 없으면 미정)', () => {
    const g = demandGrid([src({})])
    expect(g.total).toBe(g.cells.reduce((a, c) => a + c.needed, 0))
    expect(planStatus(src({ kind: 'map' }), null)).toBe('confirmed')
    expect(planStatus(src({}), { status: 'proposed' })).toBe('proposed')
    expect(planStatus(src({ books: null }), null)).toBe('unset')
  })
})
