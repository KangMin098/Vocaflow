// apps/web/src/lib/csat/attempts/__tests__/criterion.test.ts
import { describe, expect, it } from 'vitest'

import { criterionFormula, criterionOf, criterionTagSeed } from '../criterion'

const goal = { relation: '유형 관계 문장', answerDesign: '정답 설계', pitfalls: ['굳기 쉬운 요령 1', '요령 2'] }
const principle = { statement: ' 문항에서 얻은 기준 ', when_applies: ['통하는 조건 A', ' '], when_not: ['안 통하는 조건 B'] }

describe('criterionOf', () => {
  it('문항별 원리가 있으면 그것 — 「이 문항의 기준」', () => {
    expect(criterionOf(principle, goal)).toEqual({ source: 'item', label: '이 문항의 기준', statement: '문항에서 얻은 기준', when: ['통하는 조건 A'], whenNot: ['안 통하는 조건 B'] })
  })
  it('없으면 유형 문장 — 「이 유형의 기준」 으로 구분', () => {
    expect(criterionOf(null, goal)).toEqual({ source: 'type', label: '이 유형의 기준', statement: '유형 관계 문장', when: ['정답 설계'], whenNot: ['굳기 쉬운 요령 1'] })
    expect(criterionOf({ ...principle, statement: '  ' }, goal)?.source).toBe('type')
  })
  it('둘 다 없으면 없다', () => {
    expect(criterionOf(null, null)).toBeNull()
  })
})

describe('저장 — 표시와 같은 규칙', () => {
  it('유형 문장의 태그 씨앗은 예전 식 그대로(이미 저장한 줄과 같은 줄)', () => {
    expect(criterionTagSeed(criterionOf(null, goal)!, 'R-BLANK')).toBe('theater|R-BLANK|유형 관계 문장')
  })
  it('저장 문장은 화면에 보인 문장이고 조건 · 한계도 같다', () => {
    const c = criterionOf(principle, goal)!
    expect(criterionFormula(c, { tag: 't1', typeId: 'R-BLANK', itemId: '2026#34', prevSources: ['2025#31', '2026#34'] })).toEqual({
      tag: 't1', text: '문항에서 얻은 기준', type: 'R-BLANK', sources: ['2025#31', '2026#34'], conditions: '통하는 조건 A', limit: '안 통하는 조건 B', from: 'theater',
    })
    expect(criterionTagSeed(c, 'R-BLANK')).not.toBe(criterionTagSeed(criterionOf(null, goal)!, 'R-BLANK'))
  })
})
