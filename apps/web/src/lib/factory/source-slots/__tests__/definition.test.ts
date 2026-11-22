// apps/web/src/lib/factory/source-slots/__tests__/definition.test.ts
import { describe, expect, it } from 'vitest'
import { FACTORY_TYPE } from '@/lib/csat/map/v5/bank'
import {
  cellsForSlot, judgeSlot, judgeTable, neededPassages, passRateOf, SLOT_TYPES, type SlotInput,
} from '../definition'

const base: SlotInput = { band: 'top', type: 'topic', cells: 3, typedSpans: 0, allSpans: 1000 }

describe('source-slots definition', () => {
  it('자리 유형은 전부 공장 FACTORY_TYPE 이름이다', () => {
    for (const t of SLOT_TYPES) expect(FACTORY_TYPE[t]).toBeTruthy()
  })
  it('통과율: 기록이 있으면 admitted/loaded, 없으면 50% 어림', () => {
    expect(passRateOf('topic')).toEqual({ rate: 21 / 32, estimated: false })
    expect(passRateOf('purpose')).toEqual({ rate: 0.5, estimated: true })
  })
  it('필요량 = 칸 × 2 × 16 ÷ 통과율(올림) · 칸 0 이면 0', () => {
    expect(neededPassages(1, { rate: 0.5, estimated: true })).toBe(64)
    expect(neededPassages(2, { rate: 21 / 32, estimated: false })).toBe(Math.ceil(64 / (21 / 32)))
    expect(neededPassages(0, { rate: 0.5, estimated: true })).toBe(0)
  })
  it('보유가 필요 이상이면 enough', () => {
    const r = judgeSlot({ ...base, typedSpans: 500 })
    expect(r.verdict).toBe('enough')
    expect(r.typeUnconfirmed).toBe(true)
  })
  it('설계 글 유형이 모자라면 write · 일반 유형은 read', () => {
    expect(judgeSlot({ ...base, type: 'order_choice', typedSpans: 4 }).verdict).toBe('write')
    expect(judgeSlot({ ...base, type: 'blank', typedSpans: 10 }).verdict).toBe('read')
  })
  it('이웃 보유로 채워지면 neighbor', () => {
    expect(judgeSlot({ ...base, type: 'title', typedSpans: 24, neighborSpans: 2000 }).verdict).toBe('neighbor')
  })
  it('어휘 · 어법은 띠 안 전체로 센다(유형 미확인 아님)', () => {
    const r = judgeSlot({ ...base, type: 'grammar_choice', typedSpans: 1, allSpans: 5000 })
    expect(r.have).toBe(5000)
    expect(r.verdict).toBe('enough')
    expect(r.typeUnconfirmed).toBe(false)
  })
  it('below 와 기출 칸 0~1 은 out', () => {
    expect(judgeSlot({ ...base, band: 'below', typedSpans: 9999 }).verdict).toBe('out')
    expect(judgeSlot({ ...base, cells: 1, typedSpans: 9999 }).verdict).toBe('out')
  })
  it('칸 수는 학습지도 cell-type-mix 에서 센다', () => {
    const mix = { cells: { kice3: { 'R1-D1': { 'R-TOPIC': 3 }, 'R1-D2': { 'R-TOPIC': 1, 'R-GIST': 2 }, 'R2-D1': { 'R-ORDER': 5 } } } }
    expect(cellsForSlot('top', 'topic', mix)).toBe(2)
    expect(cellsForSlot('below', 'topic', mix)).toBe(0)
    expect(cellsForSlot('hak1', 'topic', mix)).toBe(0)
  })
  it('judgeTable 은 이웃 보유를 같은 띠에서 더한다', () => {
    const mix = { cells: { kice3: { a: { 'R-TITLE': 1, 'R-TOPIC': 1 }, b: { 'R-TITLE': 1, 'R-TOPIC': 1 } } } }
    const out = judgeTable([
      { band: 'top', type: 'title', typedSpans: 1, allSpans: 10 },
      { band: 'top', type: 'topic', typedSpans: 500, allSpans: 10 },
    ], { mix })
    expect(out[0].verdict).toBe('neighbor')
    expect(out[1].verdict).toBe('enough')
  })
})
