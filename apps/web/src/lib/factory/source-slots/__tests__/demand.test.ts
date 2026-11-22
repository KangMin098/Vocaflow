// apps/web/src/lib/factory/source-slots/__tests__/demand.test.ts
import { describe, expect, it } from 'vitest'
import { demandNeeded, demandSum, totalNeeded, withPlan } from '../demand'
import type { DemandSource } from '../demand-sources'

const mix = { cells: { kice3: { a: { 'R-TOPIC': 1 }, b: { 'R-TOPIC': 2 } } } }
const map: DemandSource = { id: 'learning_map', name: 'm', kind: 'map', books: null, passagesPerBook: 16, itemsPerBook: 16, bands: ['top'], types: 'all', genres: null, reuseWithOthers: null, evidence: [] }
const series: DemandSource = { id: 's', name: 's', kind: 'series', books: 6, passagesPerBook: null, itemsPerBook: 60, bands: ['hak1', 'top'], types: ['topic', 'blank'], genres: null, reuseWithOthers: null, evidence: [] }

describe('demand', () => {
  it('학습지도는 칸 × 32 ÷ 통과율', () => {
    expect(demandNeeded(map, 'top', 'topic', mix)).toBe(Math.ceil(64 / (21 / 32)))
    expect(demandNeeded(map, 'hak1', 'topic', mix)).toBe(0)
  })
  it('계획 미정 시리즈는 null · 자리 밖은 0', () => {
    expect(demandNeeded(series, 'top', 'topic')).toBeNull()
    expect(demandNeeded(series, 'top', 'order_choice')).toBe(0)
    expect(demandNeeded(series, 'hak2', 'topic')).toBe(0)
  })
  it('계획 값을 넣으면 권수 × 권당 지문 ÷ 자리 수 ÷ 통과율', () => {
    const s = withPlan(series, { passagesPerBook: 20 })
    expect(demandNeeded(s, 'top', 'blank')).toBe(Math.ceil((6 * 20) / 4 / (22 / 80)))
    expect(demandSum(s)).not.toBeNull()
  })
  it('전체 합은 미정 수요원을 빼고 이름을 남긴다', () => {
    const t = totalNeeded([map, series], 'top', 'topic', mix)
    expect(t.unsetSources).toEqual(['s'])
    expect(t.needed).toBe(demandNeeded(map, 'top', 'topic', mix))
  })
})

describe('totalNeeded mode', () => {
  it('shared 는 최댓값, 기본은 합', () => {
    const base = { genres: null, reuseWithOthers: null, evidence: [], itemsPerBook: 10, kind: 'series' as const, bands: ['hak1' as const], types: ['topic' as const] }
    const srcs = [{ ...base, id: 'a', name: 'A', books: 1, passagesPerBook: 10 }, { ...base, id: 'b', name: 'B', books: 3, passagesPerBook: 10 }]
    const sum = totalNeeded(srcs, 'hak1', 'topic').needed
    const max = totalNeeded(srcs, 'hak1', 'topic', undefined, 'shared').needed
    expect(max).toBe(totalNeeded([srcs[1]], 'hak1', 'topic').needed)
    expect(sum).toBe(totalNeeded([srcs[0]], 'hak1', 'topic').needed + max)
  })
})
