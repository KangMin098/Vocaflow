// apps/web/src/lib/csat/map/v5/__tests__/type-mean-basis.test.ts
// 교재 맞춤의 기준별 유형 평균표(v5-canon-1.15 · S48 · S47 ㉣ · CSAT_MAP_CELL_MIX=1 뒤).
//   · 고1 · 고2 기준은 그 학년 학력평가(2022~2026) 유형 평균 · 문항이 적거나 없는 유형 · 고3 · 수능은 평가원 평균
//   · 칸 상태 · 판정에 쓰는 typeMeanLevel 은 그대로
//   · 꺼짐 = 지금과 같음(loadBankView · verifyPick · 화면 말) · 켜면 고1 R3-D1 에 주장 교재가 「정확」

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => { throw new Error('시험에서는 쓰지 않는다') } }))

import hakTypeMean from '../type-mean.hak.data.json'
import { BANK_NOTE, fitOf, fitSays, itemTypesForCell, itemTypesNearCell, noOfferSays, offerOf, offersForCell, type BankOffer } from '../bank'
import { loadBankView, verifyPick } from '../bank-server'
import { basisTypeMean, basisTypeMeanLevel, CANON_REV, HAK_TYPE_MIN_ITEMS, TYPE_TABLE, typeMeanLevel } from '../definition'
import { planLines } from '../plan'

const ID = (n: number) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`
const row = (n: number, over: Record<string, unknown> = {}) => ({ id: ID(n), title: `교재 ${n}`, basis: 'g1', map_task: 'R3', item_types: ['claim', 'claim'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 9, passage_band: 'in', passage_vl_avg: 3, edition: 1, ...over })
const offer = (r: Record<string, unknown>) => offerOf(r) as BankOffer
const G1 = { basis: 'g1', byBasis: true } as const

describe('정본 판 · 자료', () => {
  it('v5-canon-1.15', () => expect(CANON_REV).toBe('v5-canon-1.15'))
  it('학년별 평균은 평가원 표에 있는 유형만 · 값은 0~1 · 문항 수는 정수', () => {
    const g = (hakTypeMean as unknown as { grades: Record<string, Record<string, [number, number]>> }).grades
    for (const b of ['g1', 'g2']) for (const [t, [m, n]] of Object.entries(g[b])) {
      expect(TYPE_TABLE[t], `${b} ${t}`).toBeDefined()
      expect(m > 0 && m < 1 && Number.isInteger(n) && n > 0).toBe(true)
    }
  })
})

describe('basisTypeMean', () => {
  it('고1 · 고2 = 그 학년 학평 평균 · 고3 · 수능 = 평가원', () => {
    expect(basisTypeMean('R-CLAIM', 'g1')).toEqual({ meanWrong: 0.126, source: 'hak' })
    expect(basisTypeMean('R-CLAIM', 'g2')).toEqual({ meanWrong: 0.149, source: 'hak' })
    expect(basisTypeMean('R-CLAIM', 'kice3')).toEqual({ meanWrong: 0.16, source: 'kice' })
    expect(basisTypeMeanLevel('R-CLAIM', 'g1')).toBe(1)
    expect(basisTypeMeanLevel('R-TITLE', 'g1')).toBe(2) // 평가원 0.350 = D3 · 고1 0.285 = D2
    expect(basisTypeMeanLevel('R-BLANK', 'g2')).toBe(3) // 평가원 0.551 = D4
  })
  it('없는 유형(2022~ 학평에 단독 지칭 없음) · 문항이 적은 유형은 평가원 평균', () => {
    expect(basisTypeMean('R-REFER', 'g1')).toEqual({ meanWrong: 0.19, source: 'kice' })
    expect(HAK_TYPE_MIN_ITEMS).toBe(10)
    expect(basisTypeMean('R-NOPE', 'g1')).toBeNull()
  })
  it('칸 상태 · 판정에 쓰는 유형 평균(typeMeanLevel)은 그대로', () => {
    expect(typeMeanLevel('R-CLAIM', null)).toBe(2)
    expect(typeMeanLevel('R-TITLE', null)).toBe(3)
  })
})

describe('교재 맞춤', () => {
  it('규칙 없음(지금): 고1 R3-D1 에 정확 유형 없음 · 규칙(기준별): 주장', () => {
    expect(itemTypesForCell('R3-D1')).toEqual([])
    expect(itemTypesForCell('R3-D1', G1)).toEqual(['claim'])
    expect(itemTypesForCell('R3-D1', { basis: 'g2', byBasis: true })).toEqual(['claim'])
    expect(itemTypesForCell('R3-D1', { basis: 'kice3', byBasis: true })).toEqual([]) // 고3 · 수능은 평가원 표 그대로
    expect(itemTypesNearCell('R3-D1', G1)).toContain('claim')
  })
  it('주장 교재: 지금은 R3-D1 의 「한 단계 어려운」 이웃 · 기준별 표면 R3-D1 의 정확 교재', () => {
    const o = offer(row(1))
    expect(fitOf(o, 'g1', 'R3-D1')).toEqual({ fit: 'harder', share: 0, tier: 'neighbor' })
    expect(fitOf(o, 'g1', 'R3-D1', true)).toEqual({ fit: 'exact', share: 1, tier: 'exact' })
    expect(fitSays(offersForCell([o], 'g1', 'R3-D1', new Set(), true)[0], 'R3-D1', G1)).toBe(BANK_NOTE)
  })
  it('제목 · 요약 교재(고1): 지금은 R3-D3 정확 · 기준별 표면 R3-D2 · R3-D3 두 칸의 섞임(절반)', () => {
    const o = offer(row(2, { item_types: ['title', 'summary'] }))
    expect(fitOf(o, 'g1', 'R3-D3')?.fit).toBe('exact')
    expect(fitOf(o, 'g1', 'R3-D2')?.fit).toBe('harder')
    expect(fitOf(o, 'g1', 'R3-D3', true)).toEqual({ fit: 'mixed', share: 0.5, tier: 'exact' })
    expect(fitOf(o, 'g1', 'R3-D2', true)).toEqual({ fit: 'mixed', share: 0.5, tier: 'exact' })
  })
  it('고3 · 수능 교재는 규칙을 켜도 그대로', () => {
    const o = offer(row(3, { basis: 'kice3' }))
    expect(fitOf(o, 'kice3', 'R3-D1', true)).toEqual(fitOf(o, 'kice3', 'R3-D1'))
  })
  it('교재 없는 칸의 말도 같은 표로', () => {
    expect(noOfferSays('R3-D1', 8)).not.toContain('이 칸의 유형(주장)')
    expect(noOfferSays('R3-D1', 8, G1)).toContain('이 칸의 유형(주장)을 주 8문항')
  })
})

// ── 서버 ─────────────────────────────────────────────────────────────────────
function fakeDb(found: Record<string, unknown>[]) {
  const asked: unknown[] = []
  const db = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === 'bank_products_for') { asked.push(args.p_item_types); return { data: found, error: null } }
      if (name === 'bank_product_outline' || name === 'bank_progress') return { data: [], error: null }
      throw new Error(`모르는 함수 ${name}`)
    },
  }
  return { db: db as unknown as SupabaseClient, asked }
}
const view = { lines: planLines([{ cell: 'R3-D1' }]), progress: null }

describe('loadBankView · verifyPick', () => {
  it('꺼짐: 지금과 같다(byBasis 키 없음 · 주장 교재는 이웃)', async () => {
    const off = await loadBankView(fakeDb([row(1)]).db, 'g1', view, {})
    expect('byBasis' in off).toBe(false)
    expect(off.offers['R3-D1'][0].fit).toBe('harder')
  })
  it('켜짐: 주장 교재가 고1 R3-D1 의 정확 교재 · byBasis 알림', async () => {
    const on = await loadBankView(fakeDb([row(1)]).db, 'g1', view, { CSAT_MAP_CELL_MIX: '1' })
    expect(on.byBasis).toBe(true)
    expect(on.offers['R3-D1'][0]).toMatchObject({ fit: 'exact', tier: 'exact' })
    expect('mix' in on.offers['R3-D1'][0]).toBe(false) // 정확 단이라 칸 구성 몫을 붙이지 않는다
    expect(on.mix?.['R3-D1']).toBeUndefined()
  })
  it('verifyPick 도 같은 표 — 저장되는 fit 이 화면과 같다', async () => {
    expect(await verifyPick(fakeDb([row(1)]).db, 'g1', 'R3-D1', ID(1), false, {})).toEqual({ title: '교재 1', fit: 'harder' })
    expect(await verifyPick(fakeDb([row(1)]).db, 'g1', 'R3-D1', ID(1), false, { CSAT_MAP_CELL_MIX: '1' })).toEqual({ title: '교재 1', fit: 'exact' })
  })
})
