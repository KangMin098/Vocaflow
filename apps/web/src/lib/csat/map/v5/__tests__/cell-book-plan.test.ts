// apps/web/src/lib/csat/map/v5/__tests__/cell-book-plan.test.ts
//
// 교재를 만들지 않기로 정한 칸(작업 A S65 판정 · B 결정 2026-11-21) — 고1 · 고2 R1-D2 「교재 없는 칸」 · R4-D2 · E2-D2 「이웃 품목만」.
// 표시만 바뀐다: 다른 기준(kice3) · 다른 칸 · 기준을 넘기지 않는 호출은 지금 말 그대로.
import { describe, expect, it } from 'vitest'

import { cellBookPlan, CELL_BOOK_PLAN, noOfferSays, offersForCell, type BankOffer } from '../bank'
import type { Basis, CellId } from '../definition'

describe('칸별 교재 계획', () => {
  it('고1 · 고2: R1-D2 교재 없는 칸 · R4-D2 · E2-D2 이웃 품목만', () => {
    for (const b of ['g1', 'g2'] as const) {
      expect(cellBookPlan(b, 'R1-D2')).toBe('none')
      expect(cellBookPlan(b, 'R4-D2')).toBe('neighbor_only')
      expect(cellBookPlan(b, 'E2-D2')).toBe('neighbor_only')
    }
    expect(CELL_BOOK_PLAN.kice3).toEqual({ 'R2-D4': 'neighbor_only', 'S2-D2': 'neighbor_only', 'S2-D4': 'neighbor_only', 'R3-D1': 'neighbor_only', 'V2-D2': 'neighbor_only' })
    expect(cellBookPlan('kice3', 'R1-D2')).toBeNull()
    expect(cellBookPlan(null, 'R1-D2')).toBeNull()
    expect(cellBookPlan('g1', 'R3-D1')).toBe('neighbor_only')
    expect(cellBookPlan('g2', 'R3-D1')).toBeNull()
  })

  it('교재 없는 칸은 「교재 없는 칸」 이라고 말하고 앱 밖 연습 길은 그대로 준다', () => {
    const s = noOfferSays('R1-D2', 8, null, 'g1')
    expect(s.startsWith('이 칸은 교재를 만들지 않는 칸이에요(교재 없는 칸')).toBe(true)
    expect(s).toContain('주 8문항 연습하고 「한 것 표시」 를 해요.')
    expect(s).not.toContain('아직 없어요.')
  })

  it('이웃 품목만인 칸은 이웃 유형 교재로 이어 간다고 말한다', () => {
    const s = noOfferSays('E2-D2', 8, null, 'g2')
    expect(s.startsWith('이 칸에 꼭 맞춘 교재는 만들지 않고, 같은 과제의 한 단계 이웃 유형 교재로 이어 가요')).toBe(true)
    expect(s).toContain('주 8문항 연습')
  })

  it('기준을 넘기지 않거나 고3 이면 지금 말 그대로', () => {
    expect(noOfferSays('R1-D2', 8, null)).toBe(noOfferSays('R1-D2', 8, null, 'kice3'))
    expect(noOfferSays('R1-D2', 8, null).startsWith('이 칸에 맞는 교재가 아직 없어요.')).toBe(true)
  })

  // N 11-22 밤 · 개발 DB 열린 권(state open) 그대로 — 이웃으로 실제 카드가 뜨는 권 id 를 고정한다
  it('새 이웃만 칸 넷 — 고1 V2-D2 · 고2 V2-D4 · 고3 R3-D1 · 고3 V2-D2 에 이웃 권이 뜬다', () => {
    const o = (basis: Basis, mapTask: string, id: string, itemTypes: string[]): BankOffer => ({ id, title: id, basis, mapTask, itemTypes, units: 2, lessonsPerUnit: 4, itemsPerLesson: 2, lessonMinutes: 9, passageBand: 'in', passageVlAvg: 3, edition: 1 })
    const open: BankOffer[] = [
      o('g1', 'V2', '295a4611', ['vocab_choice']), o('g1', 'V2', '2df8d2a8', ['vocab_choice']),
      o('g2', 'V2', '0739ae46', ['vocab_choice']), o('g2', 'V2', '20ac388f', ['vocab_choice']),
      o('kice3', 'V2', 'e2f7ca87', ['vocab_choice']), o('kice3', 'V2', '843d530b', ['vocab_choice']),
      o('kice3', 'R3', '36048604', ['topic', 'main_point']), o('kice3', 'R3', '33f3c328', ['claim', 'main_point']), o('kice3', 'R3', '0393ee91', ['topic', 'main_point']), o('kice3', 'R3', 'a0a97096', ['topic', 'main_point']),
      o('kice3', 'R3', '4792d8be', ['title', 'summary']), o('kice3', 'R3', '345456a4', ['title', 'summary']), o('kice3', 'R3', '3bf52878', ['title', 'summary']),
    ]
    const cases: [Basis, CellId, string[], string][] = [
      ['g1', 'V2-D2', ['295a4611', '2df8d2a8'], 'harder'],
      ['g2', 'V2-D4', ['0739ae46', '20ac388f'], 'easier'],
      ['kice3', 'R3-D1', ['36048604', '33f3c328', '0393ee91', 'a0a97096'], 'harder'],
      ['kice3', 'V2-D2', ['e2f7ca87', '843d530b'], 'harder'],
    ]
    for (const [b, cell, ids, fit] of cases) {
      expect(cellBookPlan(b, cell)).toBe('neighbor_only')
      for (const byBasis of [false, true]) {
        const shown = offersForCell(open.filter((x) => x.basis === b), b, cell, new Set(), byBasis)
        expect(shown.map((x) => x.id).sort()).toEqual([...ids].sort())
        expect(shown.every((x) => x.tier === 'neighbor' && x.fit === fit)).toBe(true)
      }
    }
  })
})
