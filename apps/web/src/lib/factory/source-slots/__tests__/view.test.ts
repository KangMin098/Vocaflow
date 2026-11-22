// apps/web/src/lib/factory/source-slots/__tests__/view.test.ts
import { describe, expect, it } from 'vitest'

import { SLOT_BANDS, SLOT_TYPES } from '../definition'
import { buildSlotGrid, demandPlanUnset, parseDemand, parseSlotSelection, slotKey, summarizeGaps } from '../view'

describe('buildSlotGrid', () => {
  it('모든 띠 × 유형 칸을 만들고 모르는 행을 센다', () => {
    const g = buildSlotGrid([
      { band: 'hak1', type: 'topic', typed_spans: 5, all_spans: 100, used_spans: 2 },
      { band: 'hak9', type: 'topic', typed_spans: 1, all_spans: 1, used_spans: 0 },
      { band: 'top', type: 'order', typed_spans: 1, all_spans: 1, used_spans: 0 },
    ])
    expect(g.cells.size).toBe(SLOT_BANDS.length * SLOT_TYPES.length)
    expect(g.unknownRows).toBe(2)
    expect(g.cells.get(slotKey('hak1', 'topic'))?.have).toBe(5)
    expect(g.used.get(slotKey('hak1', 'topic'))).toBe(2)
  })
  it('행 없는 any-passage 자리는 그 띠 전체 수로 센다 · below 는 대상 밖', () => {
    const g = buildSlotGrid([{ band: 'hak2', type: 'topic', typed_spans: 3, all_spans: 40, used_spans: null }])
    expect(g.cells.get(slotKey('hak2', 'vocab_choice'))?.have).toBe(40)
    expect(g.cells.get(slotKey('below', 'topic'))?.verdict).toBe('out')
  })
  it('유형 적합 표시가 없으면 유형 미확인', () => {
    const g = buildSlotGrid([])
    expect(g.cells.get(slotKey('hak1', 'blank'))?.typeUnconfirmed).toBe(true)
    expect(g.cells.get(slotKey('hak1', 'grammar_choice'))?.typeUnconfirmed).toBe(false)
  })
})

describe('parseSlotSelection', () => {
  it('둘 다 맞을 때만', () => {
    expect(parseSlotSelection('top', 'blank')).toEqual({ band: 'top', type: 'blank' })
    expect(parseSlotSelection(['hak1'], ['insert'])).toEqual({ band: 'hak1', type: 'insert' })
    expect(parseSlotSelection('top', 'nope')).toBeNull()
    expect(parseSlotSelection(undefined, 'blank')).toBeNull()
  })
})

describe('summarizeGaps', () => {
  it('빠진 줄만 많은 순으로', () => {
    const s = summarizeGaps([
      { label: 'a', expected: 10, loaded: 10, missing: 0 },
      { label: 'b', expected: 10, loaded: 7, missing: 3 },
      { label: 'c', expected: 20, loaded: 12, missing: 8 },
    ])
    expect(s.total).toBe(11)
    expect(s.items.map((i) => i.label)).toEqual(['c', 'b'])
  })
})

describe('demand', () => {
  const src = [
    { id: 'learning_map', name: '학습 지도', books: 2, passagesPerBook: 16, itemsPerBook: 16 },
    { id: 'x', name: 'X', books: null, passagesPerBook: 10, itemsPerBook: 10 },
  ]
  it('모르는 id 는 all', () => {
    expect(parseDemand('x', src)).toBe('x')
    expect(parseDemand('nope', src)).toBe('all')
    expect(parseDemand(undefined, src)).toBe('all')
  })
  it('계획 값이 비면 미정', () => {
    expect(demandPlanUnset(src[0])).toBe(false)
    expect(demandPlanUnset(src[1])).toBe(true)
  })
  it('demand 인자는 지금 격자를 바꾸지 않는다', () => {
    const rows = [{ band: 'hak1', type: 'topic', typed_spans: 5, all_spans: 9, used_spans: 0 }]
    expect(buildSlotGrid(rows, { demand: 'x' }).cells.get(slotKey('hak1', 'topic'))).toEqual(buildSlotGrid(rows).cells.get(slotKey('hak1', 'topic')))
  })
})
