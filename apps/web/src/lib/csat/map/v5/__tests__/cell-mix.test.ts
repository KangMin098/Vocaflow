// apps/web/src/lib/csat/map/v5/__tests__/cell-mix.test.ts
// 칸의 실제 기출 유형 구성(S47 · CSAT_MAP_CELL_MIX=1 · 기본 꺼짐).
//   · 자료(cell-type-mix.data.json)가 기준 · 칸 꼴에 맞고 합이 읽은 수(3,528)와 같다
//   · 정확히 맞는 교재 유형이 없는 칸(R3-D1 …)에서 이웃 교재 곁에 「이 칸의 실제 기출 가운데 k% 가 같은 유형」 · 교재가 없는 칸에 구성 한 줄
//   · 꺼져 있으면 loadBankView 결과 · 교재 곁의 말이 지금과 같다 · 켜도 규칙 B(고르는 교재 · 순서 · fit)는 그대로

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => { throw new Error('시험에서는 쓰지 않는다') } }))

import mixData from '../cell-type-mix.data.json'
import { BANK_NOTE, cellMixFitOf, cellMixSays, cellTypeMix, fitSays, MIX_MIN_ITEMS, offerOf, offersForCell, withCellMix, type BankOffer } from '../bank'
import { loadBankView } from '../bank-server'
import { BASES, parseCell, tasksOf } from '../definition'
import { CELL_MIX_ENV, cellMixOn } from '../engine'
import { planLines } from '../plan'

const ID = (n: number) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`
const row = (n: number, over: Record<string, unknown> = {}) => ({ id: ID(n), title: `교재 ${n}`, basis: 'kice3', map_task: 'R3', item_types: ['claim', 'main_point'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3, edition: 1, ...over })
const offers = (rs: Record<string, unknown>[]) => rs.map(offerOf).filter((x): x is BankOffer => x !== null)

describe('스위치', () => {
  it('CSAT_MAP_CELL_MIX=1 일 때만 켜진다', () => {
    expect(CELL_MIX_ENV).toBe('CSAT_MAP_CELL_MIX')
    expect(cellMixOn({})).toBe(false)
    expect(cellMixOn({ CSAT_MAP_CELL_MIX: 'true' })).toBe(false)
    expect(cellMixOn({ CSAT_MAP_CELL_MIX: '1' })).toBe(true)
  })
})

describe('자료', () => {
  const cells = (mixData as unknown as { cells: Record<string, Record<string, Record<string, number>>> }).cells
  it('기준 셋 · 그 기준의 독해 칸만 · 합 3,528', () => {
    expect(Object.keys(cells).sort()).toEqual([...BASES].sort())
    let total = 0
    for (const b of BASES) {
      const tasks = new Set(tasksOf(b).filter((t) => t.section === 'reading').map((t) => t.id))
      for (const [cell, types] of Object.entries(cells[b])) {
        const p = parseCell(cell)
        expect(p && tasks.has(p.task), `${b} ${cell}`).toBe(true)
        for (const n of Object.values(types)) { expect(Number.isInteger(n) && n > 0).toBe(true); total += n }
      }
    }
    expect(total).toBe(3528)
  })
})

describe('칸 구성의 말', () => {
  it('고3 · 수능 R3-D1 — 유형 평균으로는 이웃만이지만 실제 기출은 주장 · 요지', () => {
    const mix = cellTypeMix('kice3', 'R3-D1')
    expect(mix.slice(0, 2).map((m) => m.type)).toEqual(['R-CLAIM', 'R-GIST'])
    expect(cellMixSays('kice3', 'R3-D1')).toBe('이 칸의 실제 기출 문항(67개)은 주장 51% · 요지 42% · 그 밖 7%이에요 — 앱 밖에서 연습할 때 이 유형의 기출을 골라요.')
  })
  it('공장 유형이 없는 칸(E2)도 평가원 유형 이름으로 말한다', () => {
    expect(cellMixSays('g1', 'E2-D2')).toBe('이 칸의 실제 기출 문항(70개)은 장문 내용 일치 34% · 도표 31% · 내용 일치 20% · 그 밖 14%이에요 — 앱 밖에서 연습할 때 이 유형의 기출을 골라요.')
  })
  it('문항이 적은 칸 · 듣기 · 없는 칸은 말하지 않는다', () => {
    expect(cellTypeMix('kice3', 'R6-D1').reduce((a, m) => a + m.n, 0)).toBeLessThan(MIX_MIN_ITEMS)
    expect(cellMixSays('kice3', 'R6-D1')).toBeNull()
    expect(cellMixSays('kice3', 'L2-D2')).toBeNull()
    expect(cellMixSays('g1', 'L0-D2')).toBeNull()
  })
  it('이웃 교재의 몫 — 주장 · 요지 교재는 R3-D1 기출의 93%', () => {
    const [o] = offers([row(1)])
    const m = cellMixFitOf(o, 'kice3', 'R3-D1')!
    expect(m.examItems).toBe(67)
    expect(m.share).toBeCloseTo(62 / 67, 6)
    const [shown] = withCellMix({ 'R3-D1': offersForCell([o], 'kice3', 'R3-D1') }, 'kice3')['R3-D1']
    expect(shown.tier).toBe('neighbor')
    expect(fitSays(shown, 'R3-D1')).toContain('다만 이 칸의 실제 기출 문항 67개 가운데 93%가 이 교재와 같은 유형(주장 · 요지)이에요 — 같은 유형 가운데 이 칸 난도의 문항이에요.')
    expect(fitSays(shown, 'R3-D1')).not.toMatch(/채워|딱 맞는|추천/)
  })
  it('몫이 적으면 적다고 말한다(지어내지 않는다)', () => {
    const [o] = offers([row(1, { map_task: 'R1', item_types: ['refer'] })])
    const [shown] = withCellMix({ 'R1-D1': offersForCell([o], 'kice3', 'R1-D1') }, 'kice3')['R1-D1']
    expect(fitSays(shown, 'R1-D1')).toContain('이 칸의 실제 기출 문항에는 이 교재의 유형이 적어요(32개 가운데 3%).')
  })
  it('정확 단 교재에는 붙지 않는다', () => {
    const exact = offersForCell(offers([row(1)]), 'kice3', 'R3-D2')
    expect(exact[0].tier).toBe('exact')
    const out = withCellMix({ 'R3-D2': exact }, 'kice3')['R3-D2']
    expect('mix' in out[0]).toBe(false)
    expect(fitSays(out[0], 'R3-D2')).toBe(BANK_NOTE)
  })
})

// ── loadBankView ──────────────────────────────────────────────────────────────
function fakeDb(found: Record<string, unknown>[]) {
  const db = {
    rpc: async (name: string) => {
      if (name === 'bank_products_for') return { data: found, error: null }
      if (name === 'bank_product_outline' || name === 'bank_progress') return { data: [], error: null }
      throw new Error(`모르는 함수 ${name}`)
    },
  }
  return db as unknown as SupabaseClient
}
const view = { lines: planLines([{ cell: 'R3-D1' }, { cell: 'R3-D2' }, { cell: 'E2-D1' }]), progress: null }

describe('loadBankView', () => {
  it('꺼짐: 지금과 같다(mix 키 없음)', async () => {
    const off = await loadBankView(fakeDb([row(1)]), 'kice3', view, {})
    expect(JSON.stringify(off)).not.toContain('"mix"')
    expect(off.offers['R3-D1'].map((o) => o.id)).toEqual([ID(1)])
  })
  it('켜짐: 이웃 교재에 몫 · 정확 교재가 없는 칸에 구성 한 줄 · 고르는 교재와 순서는 그대로', async () => {
    const off = await loadBankView(fakeDb([row(1)]), 'kice3', view, {})
    const on = await loadBankView(fakeDb([row(1)]), 'kice3', view, { CSAT_MAP_CELL_MIX: '1' })
    expect(on.offers['R3-D1'][0].mix?.examItems).toBe(67)
    expect('mix' in on.offers['R3-D2'][0]).toBe(false) // 정확 단
    expect(Object.keys(on.mix ?? {}).sort()).toEqual(['E2-D1', 'R3-D1']) // R3-D2 는 정확 교재가 있다
    expect(on.mix?.['E2-D1']).toMatch(/^이 칸의 실제 기출 문항\(246개\)은 안내문 46%/)
    const strip = { ...on, offers: Object.fromEntries(Object.entries(on.offers).map(([c, xs]) => [c, xs.map(({ mix: _m, ...o }) => { void _m; return o })])) }
    delete (strip as { mix?: unknown }).mix
    delete (strip as { byBasis?: unknown }).byBasis
    expect(strip).toEqual(off)
  })
})
