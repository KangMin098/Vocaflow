// apps/web/src/lib/csat/map/v5/__tests__/band-fit.test.ts
// 띠 맞춤(S45 §3 · CSAT_MAP_BAND_FIT=1 · 기본 꺼짐).
//   · 기준 → 띠: g1 = hak1 · g2 = hak2 · kice3 = top(띠 표 제안 원문) · 잰 지문이 절반 미만이면 말하지 않는다
//   · 꺼져 있으면 loadBankView 결과 · 교재 곁의 말이 지금과 같다(띠 함수도 부르지 않는다)
//   · 켜져 있어도 띠 함수가 없거나 실패하면 지금과 같다 · 띠 값이 충분한 교재에만 band 가 붙는다

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => { throw new Error('시험에서는 쓰지 않는다') } }))

import { BAND_OF_BASIS, bandFitOf, bandSays, BANK_NOTE, fitSays, offerOf, offersForCell, productBandCountsOf, withBandFit, type BankOffer, type CellOffer } from '../bank'
import { loadBankView } from '../bank-server'
import { BAND_FIT_ENV, bandFitOn } from '../engine'
import { planLines } from '../plan'

const ID = (n: number) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`
const row = (n: number, over: Record<string, unknown> = {}) => ({ id: ID(n), title: `교재 ${n}`, basis: 'kice3', map_task: 'R3', item_types: ['topic', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3, edition: 1, ...over })

describe('스위치', () => {
  it('CSAT_MAP_BAND_FIT=1 일 때만 켜진다', () => {
    expect(BAND_FIT_ENV).toBe('CSAT_MAP_BAND_FIT')
    expect(bandFitOn({})).toBe(false)
    expect(bandFitOn({ CSAT_MAP_BAND_FIT: 'true' })).toBe(false)
    expect(bandFitOn({ CSAT_MAP_BAND_FIT: '1' })).toBe(true)
  })
})

describe('띠 → 이 기준에 맞는가(bandFitOf)', () => {
  it('기준의 띠 — 고1 = 고1 학평 띠 · 고2 = 고2 학평 띠 · 고3 · 수능 = top', () => {
    expect(BAND_OF_BASIS).toEqual({ g1: 'hak1', g2: 'hak2', kice3: 'top' })
  })
  it('절반 이상이 기준 띠면 맞음 · 한 단계 아래 · 위 · 고르지 않음', () => {
    expect(bandFitOf({ total: 4, bands: { top: 2, hak2: 2 } }, 'kice3')).toEqual({ fit: 'same', total: 4, banded: 4, same: 2, lower: 2, higher: 0 })
    expect(bandFitOf({ total: 4, bands: { hak2: 3, top: 1 } }, 'kice3')?.fit).toBe('lower')
    expect(bandFitOf({ total: 4, bands: { hak2: 3, hak1: 1 } }, 'g1')?.fit).toBe('higher')
    expect(bandFitOf({ total: 4, bands: { top: 3, below: 1 } }, 'g2')?.fit).toBe('higher')
    expect(bandFitOf({ total: 4, bands: { above: 3, top: 1 } }, 'kice3')?.fit).toBe('higher')
    expect(bandFitOf({ total: 6, bands: { below: 2, hak2: 1, top: 3 } }, 'g1')).toMatchObject({ fit: 'spread', same: 0, lower: 2, higher: 4 })
  })
  it('두 단계 아래가 모여도 「한 단계」 라고 하지 않는다(고르지 않음)', () => {
    expect(bandFitOf({ total: 4, bands: { hak1: 4 } }, 'kice3')?.fit).toBe('spread')
  })
  it('띠를 잰 지문이 절반 미만이거나 없으면 말하지 않는다', () => {
    expect(bandFitOf({ total: 16, bands: { hak2: 1 } }, 'g1')).toBeNull() // 개발 DB 의 열린 품목 ae15c13c(16편 중 1편)와 같은 꼴
    expect(bandFitOf({ total: 4, bands: {} }, 'g1')).toBeNull()
    expect(bandFitOf({ total: 4, bands: { hak1: 2 } }, 'g1')?.fit).toBe('same')
  })
  it('말 — 짧게 · 잰 지문 수를 밝힌다 · 「판정」 · 「추천」 · 「딱 맞는」 없음', () => {
    const says = (['same', 'lower', 'higher', 'spread'] as const).map((fit) => bandSays({ fit, total: 4, banded: 4, same: 2, lower: 1, higher: 1 }))
    expect(says[0]).toBe('지문은 이 기준의 시험 수준에 맞아요(지문 4편 가운데 4편을 잰 값).')
    expect(says[1]).toContain('한 단계 아래')
    expect(says[2]).toContain('한 단계 위')
    expect(says[3]).toContain('이 기준 2편 · 아래 1편 · 위 1편')
    for (const s of says) expect(s).not.toMatch(/판정|추천|딱 맞/)
  })
})

describe('함수 행 → 품목별 세기(productBandCountsOf)', () => {
  it('띠 없음(null)은 전체에만 · 꼴이 맞지 않는 행은 버린다', () => {
    expect(productBandCountsOf([
      { product_id: ID(1), exam_band: 'hak2', n: 1 }, { product_id: ID(1), exam_band: null, n: 15 },
      { product_id: ID(2), exam_band: 'weird', n: 3 }, { product_id: 'x', exam_band: 'top', n: 1 }, { product_id: ID(3), exam_band: 'top', n: 0 },
    ])).toEqual({ [ID(1)]: { total: 16, bands: { hak2: 1 } } })
  })
})

describe('교재 곁의 말(fitSays) — 띠는 덧붙이기만', () => {
  const o = { ...offerOf(row(1))!, fit: 'exact' as const, share: 1, tier: 'exact' as const, finished: false, next: false }
  it('band 가 없으면 지금 말 그대로', () => {
    expect(fitSays(o, 'R3-D2')).toBe(BANK_NOTE)
  })
  it('band 가 있으면 그 뒤에 한 문장', () => {
    const band = bandFitOf({ total: 4, bands: { top: 4 } }, 'kice3')!
    expect(fitSays({ ...o, band }, 'R3-D2')).toBe(`${BANK_NOTE} 지문은 이 기준의 시험 수준에 맞아요(지문 4편 가운데 4편을 잰 값).`)
  })
  it('withBandFit — 말할 것이 없는 교재는 같은 객체(키 없음)', () => {
    const offers: Record<string, CellOffer[]> = { 'R3-D2': [o] }
    const out = withBandFit(offers, { [ID(1)]: { total: 16, bands: { top: 1 } } }, 'kice3')
    expect(out['R3-D2'][0]).toBe(o)
    expect('band' in out['R3-D2'][0]).toBe(false)
  })
})

// ── loadBankView: 꺼짐 = 지금과 같다 ──────────────────────────────────────────────
type Rpc = (name: string, args: Record<string, unknown>) => { data: unknown; error: { message: string } | null }
function fakeDb(bands: Rpc | null) {
  const calls: string[] = []
  const db = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push(name)
      if (name === 'bank_products_for') return { data: [row(1), row(2, { passage_band: 'above' }), row(3, { item_types: ['title'] })], error: null }
      if (name === 'bank_product_outline' || name === 'bank_progress') return { data: [], error: null }
      if (name === 'bank_product_bands') return bands ? bands(name, args) : { data: null, error: { message: 'function public.bank_product_bands(uuid[]) does not exist' } }
      throw new Error(`모르는 함수 ${name}`)
    },
  }
  return { db: db as unknown as SupabaseClient, calls }
}
const view = { lines: planLines([{ cell: 'R3-D2' }]), progress: null }

describe('loadBankView — 스위치가 꺼져 있으면 지금과 같다', () => {
  it('꺼짐: 띠 함수를 부르지 않고 결과가 규칙 B 그대로(띠 키 없음)', async () => {
    const { db, calls } = fakeDb(() => { throw new Error('부르면 안 된다') })
    const off = await loadBankView(db, 'kice3', view, {})
    expect(calls).not.toContain('bank_product_bands')
    const expected = offersForCell([row(1), row(2, { passage_band: 'above' }), row(3, { item_types: ['title'] })].map(offerOf).filter((x): x is BankOffer => x !== null), 'kice3', 'R3-D2')
    expect(off).toEqual({ offers: { 'R3-D2': expected }, week: null, lessons: {} })
    expect(JSON.stringify(off)).not.toContain('"band"')
    // 화면에 그리는 말도 지금 그대로
    expect(off.offers['R3-D2'].map((o) => fitSays(o, 'R3-D2'))).toEqual(expected.map((o) => fitSays(o, 'R3-D2')))
  })
  it('켜짐 + 함수 없음 · 실패 · 던짐 → 꺼짐과 같다', async () => {
    const off = await loadBankView(fakeDb(null).db, 'kice3', view, {})
    expect(await loadBankView(fakeDb(null).db, 'kice3', view, { CSAT_MAP_BAND_FIT: '1' })).toEqual(off)
    expect(await loadBankView(fakeDb(() => { throw new Error('네트워크') }).db, 'kice3', view, { CSAT_MAP_BAND_FIT: '1' })).toEqual(off)
    expect(await loadBankView(fakeDb(() => ({ data: [], error: null })).db, 'kice3', view, { CSAT_MAP_BAND_FIT: '1' })).toEqual(off)
  })
  it('켜짐 + 띠 값: 충분한 교재에만 band 가 붙고 순서 · 다른 값은 그대로', async () => {
    const off = await loadBankView(fakeDb(null).db, 'kice3', view, {})
    const { db, calls } = fakeDb((_, args) => {
      expect(args.p_product_ids).toEqual([ID(1), ID(2)])
      return { data: [{ product_id: ID(1), exam_band: 'hak2', n: 12 }, { product_id: ID(1), exam_band: null, n: 4 }, { product_id: ID(2), exam_band: 'top', n: 1 }, { product_id: ID(2), exam_band: null, n: 15 }], error: null }
    })
    const on = await loadBankView(db, 'kice3', view, { CSAT_MAP_BAND_FIT: '1' })
    expect(calls.filter((c) => c === 'bank_product_bands')).toHaveLength(1)
    const [a, b] = on.offers['R3-D2']
    expect(a.id).toBe(ID(1))
    expect(a.band).toEqual({ fit: 'lower', total: 16, banded: 12, same: 0, lower: 12, higher: 0 })
    expect(fitSays(a, 'R3-D2')).toBe(`${BANK_NOTE} 지문은 이 기준보다 한 단계 아래 시험 수준이에요(지문 16편 가운데 12편을 잰 값).`)
    expect('band' in b).toBe(false)
    const { band: _drop, ...rest } = a
    void _drop
    expect({ ...on, offers: { 'R3-D2': [rest, b] } }).toEqual(off)
  })
})
