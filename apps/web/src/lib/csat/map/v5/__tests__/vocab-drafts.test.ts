// apps/web/src/lib/csat/map/v5/__tests__/vocab-drafts.test.ts
//
// MANUAL_ORDER_B 20261119 ① — 작업 A 의 어휘 초안 두 권(고2 0739ae46 · 고3 9a7d4cb1)이 열리면 V2-D3 에 정확 교재로 붙는가.
// 품목 행은 개발 DB 의 bank_product 그대로(2026-11-19 조회 · state 만 열린 것으로 둔다 — bank_products_for 는 open 만 낸다).
import { describe, expect, it } from 'vitest'

import { FACTORY_TYPE, itemTypesForCell, itemTypesNearCell, offerOf, offersForCell, type BankOffer } from '../bank'

const row = (id: string, basis: string, title: string) => ({ id, title, basis, map_task: 'V2', item_types: ['vocab_choice', 'vocab_choice'], units: 2, lessons_per_unit: 4, items_per_lesson: 2, lesson_minutes: 8, passage_band: 'in', passage_vl_avg: null, edition: 1 })
const G2 = offerOf(row('0739ae46-d57e-4135-83d5-c1c5bed1fc2b', 'g2', '고2 문맥 속 낱말 — 어휘 2주(원장 구간)')) as BankOffer
const K3 = offerOf(row('9a7d4cb1-1d17-4c1d-a0ce-fd878b4a4540', 'kice3', '고3 · 수능 문맥 속 낱말 — 어휘 2주(원장 구간)')) as BankOffer

describe('어휘 초안 두 권 → V2-D3', () => {
  it('vocab_choice 는 평가원 R-VOCAB(V2 · 0.419 → D3)이고 은행 조회 유형에 들어간다', () => {
    expect(FACTORY_TYPE.vocab_choice).toBe('R-VOCAB')
    expect(itemTypesForCell('V2-D3')).toContain('vocab_choice')
    expect(itemTypesNearCell('V2-D3')).toContain('vocab_choice') // bank_products_for 의 p_item_types(겹침 &&)
    expect(itemTypesForCell('V2-D3', { basis: 'g2', byBasis: true })).toContain('vocab_choice') // 고2 학평 0.461 도 D3
  })
  it('고2 · 고3 초안 행이 읽히고 각 기준의 V2-D3 에 정확 교재로 붙는다 · 다른 기준 · 이웃 칸에는 붙지 않는다', () => {
    expect(G2).not.toBeNull(); expect(K3).not.toBeNull()
    for (const byBasis of [false, true]) {
      expect(offersForCell([G2, K3], 'g2', 'V2-D3', new Set(), byBasis)).toMatchObject([{ id: G2.id, fit: 'exact', tier: 'exact' }])
      expect(offersForCell([G2, K3], 'kice3', 'V2-D3', new Set(), byBasis)).toMatchObject([{ id: K3.id, fit: 'exact', tier: 'exact' }])
    }
    expect(offersForCell([K3], 'kice3', 'V2-D2').map((o) => o.fit)).toEqual(['harder']) // 한 단계 이웃은 「한 단계 어려운」 으로만
    expect(offersForCell([K3], 'kice3', 'V2-D1')).toEqual([])
  })
})
