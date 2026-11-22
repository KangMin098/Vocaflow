// apps/web/src/lib/factory/source-slots/__tests__/definition.test.ts
import { describe, expect, it } from 'vitest'
import { FACTORY_TYPE } from '@/lib/csat/map/v5/bank'
import {
  cellsForSlot, judgeSlot, judgeTable, neededPassages, neededPassRate, passRateOf, SLOT_TYPES, type SlotInput,
} from '../definition'

const base: SlotInput = { band: 'top', type: 'topic', cells: 3, typedSpans: 0, allSpans: 1000 }

describe('source-slots definition', () => {
  it('자리 유형은 전부 공장 FACTORY_TYPE 이름이다', () => {
    for (const t of SLOT_TYPES) expect(FACTORY_TYPE[t]).toBeTruthy()
  })
  it('통과율: 기록이 있으면 admitted/loaded, 없으면 50% 어림', () => {
    expect(passRateOf('topic')).toEqual({ rate: 21 / 32, estimated: false, sample: 32, kind: 'general' })
    expect(passRateOf('purpose')).toEqual({ rate: 0.5, estimated: true, sample: 0, kind: 'general' })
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

describe('K1 일반 글 / 설계 글', () => {
  it('설계 글 유형의 필요량은 설계 글 통과율 · 없으면 일반 글', () => {
    expect(neededPassRate('order_choice')).toMatchObject({ rate: 3 / 33, kind: 'designed', sample: 33, estimated: false })
    expect(neededPassRate('long_reference')).toMatchObject({ rate: 17 / 19, kind: 'designed', estimated: true })
    expect(neededPassRate('implication')).toMatchObject({ kind: 'general', sample: 31 })
    expect(neededPassRate('topic').kind).toBe('general')
  })
  it('표본 20 미만은 어림 · 일반 글 0% 는 판정에선 0, 필요량엔 기본값', () => {
    expect(passRateOf('summary').estimated).toBe(true)
    expect(passRateOf('order_choice', 'general')).toMatchObject({ rate: 0, estimated: true, sample: 18 })
  })
  it('write 칸 필요량 = 칸 × 32 ÷ 설계 글 통과율 · 칸에 표본 · 종류', () => {
    const r = judgeSlot({ band: 'top', type: 'long_reference', cells: 3, typedSpans: 0, allSpans: 0 })
    expect(r.verdict).toBe('write')
    expect(r.needed).toBe(Math.ceil(96 / (17 / 19)))
    expect(r).toMatchObject({ passSample: 19, passKind: 'designed', passEstimated: true })
  })
})

describe('함축 write 고정', () => {
  it('보유가 필요보다 많아도 write · below 는 그대로 out', () => {
    const r = judgeSlot({ band: 'top', type: 'implication', cells: 3, typedSpans: 100000, allSpans: 100000 })
    expect(r.verdict).toBe('write')
    expect(judgeSlot({ band: 'below', type: 'implication', cells: 3, typedSpans: 0, allSpans: 0 }).verdict).toBe('out')
  })
})
