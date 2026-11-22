// apps/web/src/lib/factory/source-slots/__tests__/demand-tab.test.ts
import { describe, expect, it } from 'vitest'
import { DEMAND_SLACK, demandCell, demandGrid, demandTerm, isMissingRpc, planStatus, routePassFor } from '../demand-tab'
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
  it('필요 = 필요 문항 ÷ 길 통과율 × 여유 1.2(올림) · shared 는 최댓값 · 미정은 빼고 이름을 남김', () => {
    const sources = [src({ id: 'a' }), src({ id: 'b', books: 4 }), src({ id: 'c', books: null })]
    const routes = [{ route: 'P2', item_type: 'topic', inserted: 50, passed: 25, pass_rate: '0.500', rough: false }]
    const c = demandCell(sources, 'hak1', 'topic', { routes })
    expect(c.sum).toBe(30)
    expect(c.needed).toBe(Math.ceil((30 / 0.5) * DEMAND_SLACK))
    expect(c.pass).toEqual({ route: 'P2', rate: 0.5, rough: false, sample: 50 })
    expect(c.unset).toEqual(['c'])
    expect(c.formula).toBe('필요 문항 Σ 30 ÷ P2 골라 읽기 통과율 50%(표본 50) × 여유 1.2 = 72')
    expect(demandCell(sources, 'hak1', 'topic', { reuse: 'shared', routes }).sum).toBe(20)
    expect(demandCell(sources, 'top', 'topic', { routes })).toMatchObject({ needed: 0, formula: '필요 없음' })
  })
  it('길 결과 없으면 「아직 모름」 — 어림값으로 메우지 않음 · 통과 0 도 셈 못 함 · 표본 적으면 어림', () => {
    const sources = [src({ id: 'a', types: ['topic', 'order_choice'] })]
    const none = demandCell(sources, 'hak1', 'topic')
    expect(none).toMatchObject({ needed: null, pass: null })
    expect(none.formula).toMatch(/아직 모름/)
    // 만들어 쓰는 유형은 P4 만 본다 — P1 결과가 있어도 쓰지 않음
    const routes = [
      { route: 'P1', item_type: 'order_choice', inserted: 30, passed: 30, pass_rate: 1, rough: false },
      { route: 'P4', item_type: 'order_choice', inserted: 5, passed: 0, pass_rate: 0, rough: true },
      { route: 'P1', item_type: 'topic', inserted: 0, passed: 0, pass_rate: null, rough: true },
      { route: 'P3', item_type: 'topic', inserted: 10, passed: 6, pass_rate: 0.6, rough: true },
    ]
    expect(routePassFor('order_choice', routes)).toEqual({ route: 'P4', rate: 0, rough: true, sample: 5 })
    expect(demandCell(sources, 'hak1', 'order_choice', { routes })).toMatchObject({ needed: null })
    const t = demandCell(sources, 'hak1', 'topic', { routes })
    expect(t.pass?.route).toBe('P3')
    expect(t.formula).toMatch(/P3 각색 통과율 60%\(표본 10 · 어림\)/)
    const g = demandGrid(sources, { routes })
    expect(g.unknown).toBeGreaterThan(0)
  })
  it('격자 합 · 상태(학습지도 확정 · DB 제안 · 코드 값 없으면 미정)', () => {
    const g = demandGrid([src({})])
    expect(g.total).toBe(g.cells.reduce((a, c) => a + (c.needed ?? 0), 0))
    expect(planStatus(src({ kind: 'map' }), null)).toBe('confirmed')
    expect(planStatus(src({}), { status: 'proposed' })).toBe('proposed')
    expect(planStatus(src({ books: null }), null)).toBe('unset')
  })
})

describe('주문 결과 표 → 길별 통과율(03d7b665 dry-run 값)', () => {
  // order-run --import dry-run: round 1 · P2 · inserted 86 · passed 51 · note typed=1/51 (order_choice) → RPC 합
  const routes = [{ route: 'P2', item_type: 'order_choice', inserted: 86, passed: 51, pass_rate: '0.593', rough: false }]
  const typed = [{ route: 'P2', item_type: 'order_choice', typed: 1, typed_of: 51 }]
  const order = src({ bands: ['top'], types: ['order_choice'], books: 2, passagesPerBook: 10 })
  it('구조 유형도 P4 결과가 없으면 결과 행이 있는 길을 쓴다 · 유형 붙음을 셈 줄에', () => {
    expect(routePassFor('order_choice', routes, typed)).toEqual({ route: 'P2', rate: 0.593, rough: false, sample: 86, typed: { n: 1, of: 51 } })
    const c = demandCell([order], 'top', 'order_choice', { routes, typed })
    expect(c.needed).toBe(Math.ceil((20 / 0.593) * DEMAND_SLACK))
    expect(c.formula).toContain('P2 골라 읽기 통과율 59%(표본 86 · 유형 붙음 1/51)')
  })
  it('P4 결과가 있으면 P4 먼저 · typed 못 읽으면 표시만 빠짐', () => {
    const both = [...routes, { route: 'P4', item_type: 'order_choice', inserted: 10, passed: 8, pass_rate: 0.8, rough: true }]
    expect(routePassFor('order_choice', both)?.route).toBe('P4')
    expect(routePassFor('order_choice', routes)?.typed).toBeUndefined()
  })
  it('결과 행이 없으면 여전히 아직 모름', () => {
    expect(demandCell([order], 'top', 'order_choice', { routes: [] }).needed).toBeNull()
  })
})

describe('isMissingRpc — 적용 전 함수 없음만 조용히', () => {
  const fn = 'admin_source_route_typed'
  it('함수 없음은 참 · 권한 · 다른 함수 · 그 밖 오류는 거짓', () => {
    expect(isMissingRpc(`${fn}: Could not find the function public.${fn} without parameters in the schema cache`, fn)).toBe(true)
    expect(isMissingRpc(`${fn}: function public.${fn}() does not exist`, fn)).toBe(true)
    expect(isMissingRpc(`${fn}: forbidden`, fn)).toBe(false)
    expect(isMissingRpc(`${fn}: permission denied for function ${fn}`, fn)).toBe(false)
    expect(isMissingRpc('admin_source_route_pass_rates: Could not find the function', fn)).toBe(false)
    expect(isMissingRpc(null, fn)).toBe(false)
  })
})
