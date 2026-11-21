// apps/web/src/lib/csat/map/v5/__tests__/open-products.test.ts
// S66 2단계 — 작업 A 의 열린 교재(_f/A_OPEN_PRODUCTS.md · 2026-11-19T22:50 · 열림 31 · 초안 3)가 모두
// (1) 학습지도 과제(R/E/V)에 대응하고 (2) 표가 적은 칸에 「정확」 으로 닿으며 (3) 꼭지 화면이 그 문항 모양을 그릴 수 있는지 고정한다.
// 칸은 스위치 CSAT_MAP_CELL_MIX 켬 기준(기준별 유형 평균 · v5-canon-1.15). A 가 새 유형을 열면 이 표에 더한다.
import { describe, expect, it } from 'vitest'

import { parseBankItem } from '../../../../learner/dcp-parse'
import { FACTORY_TYPE, itemTypesForCell } from '../bank'
import { parseCell, taskOfType, type Basis, type CellId } from '../definition'

const OPEN: readonly { basis: Basis; cells: CellId[]; types: string[] }[] = [
  { basis: 'g1', cells: ['R3-D2'], types: ['topic', 'main_point'] },
  { basis: 'g1', cells: ['R3-D2', 'R3-D3'], types: ['title', 'summary'] },
  { basis: 'g1', cells: ['R3-D3'], types: ['summary'] },
  { basis: 'g1', cells: ['R4-D3'], types: ['blank', 'implication'] },
  { basis: 'g1', cells: ['E2-D1'], types: ['content_match'] },
  { basis: 'g2', cells: ['R3-D2', 'R3-D3'], types: ['title', 'summary'] },
  { basis: 'g2', cells: ['R3-D1'], types: ['claim'] },
  { basis: 'g2', cells: ['E2-D1'], types: ['content_match'] },
  { basis: 'g2', cells: ['R3-D2'], types: ['topic', 'main_point'] },
  { basis: 'g2', cells: ['V2-D3'], types: ['vocab_choice'] },
  { basis: 'g2', cells: ['R3-D3'], types: ['summary'] },
  { basis: 'g2', cells: ['R4-D3'], types: ['blank', 'implication'] },
  { basis: 'kice3', cells: ['R3-D2'], types: ['topic', 'main_point'] },
  { basis: 'kice3', cells: ['R4-D4'], types: ['blank'] },
  { basis: 'kice3', cells: ['R3-D3'], types: ['title', 'summary'] },
  { basis: 'kice3', cells: ['E2-D1'], types: ['content_match'] },
  { basis: 'kice3', cells: ['V2-D3'], types: ['vocab_choice'] },
  { basis: 'kice3', cells: ['R4-D3'], types: ['implication'] },
]

const choice = (type: string) => ({ id: `x-${type}`, type, paragraph_idx: 0, payload: { passage: 'A short text.', choices: ['a', 'b', 'c', 'd', 'e'], stem_ko: '묻는 말' } })
const underline = {
  id: 'x-vocab_choice', type: 'vocab_choice', paragraph_idx: 0,
  payload: {
    sentences: ['Rules improve trust.', 'Fees reduce demand.', 'Prices rise fast.', 'Markets stay stable.', 'The goal is clear.'],
    underlines: ['improve', 'reduce', 'rise', 'stable', 'clear'].map((word, i) => ({ word, label: '①②③④⑤'[i], sentenceIdx: i })),
  },
}
const sample = (t: string) => (t === 'vocab_choice' ? underline : choice(t))

describe('A 열린 교재 유형 → 학습지도 대응(S66)', () => {
  const types = [...new Set(OPEN.flatMap((p) => p.types))]

  it.each(types)('%s 는 평가원 유형 · 지도 과제로 옮겨진다', (t) => {
    expect(FACTORY_TYPE[t]).toBeTruthy()
    expect(taskOfType(FACTORY_TYPE[t])).toMatch(/^(R[1-6]|E2|V2|S2)$/)
  })

  it.each(OPEN.flatMap((p) => p.cells.map((c) => [p.basis, c, p.types.join('·')] as const)))('%s %s 칸에 %s 가운데 하나가 정확히 닿는다', (basis, cell, ts) => {
    const exact = itemTypesForCell(cell, { basis, byBasis: true })
    expect(ts.split('·').some((t) => exact.includes(t))).toBe(true)
    expect(ts.split('·').every((t) => taskOfType(FACTORY_TYPE[t]) === parseCell(cell)!.task)).toBe(true)
  })

  it.each(types)('%s 문항은 꼭지 화면 파서(parseBankItem)가 받는다', (t) => {
    const item = parseBankItem(sample(t))
    expect(item?.type).toBe(t)
  })
})
