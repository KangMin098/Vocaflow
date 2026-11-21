// apps/web/src/lib/csat/map/v5/__tests__/fit-says-same-type.test.ts
//
// 이웃 카드 말 — 교재 유형이 이 칸 유형과 같으면 「한 단계 어려운 유형」 이 아니라 「같은 유형의 한 단계 어려운 난도」(F 17단계 낮음).
import { describe, expect, it } from 'vitest'

import type { CellId } from '../definition'
import { fitSays, itemTypesForCell } from '../bank'

const cell = 'R4-D3' as CellId
const base = { next: false, units: 1, lessonsPerUnit: 4 }

describe('이웃 카드 말 — 같은 유형이면 난도 단계라고', () => {
  it('같은 유형 · 어려운 쪽', () => {
    const types = itemTypesForCell(cell)
    expect(types.length).toBeGreaterThan(0)
    const s = fitSays({ ...base, fit: 'harder', itemTypes: types }, cell)
    expect(s).toContain('같은 유형(')
    expect(s).toContain('한 단계 어려운 난도 교재')
    expect(s).not.toContain('한 단계 어려운 유형')
  })
  it('다른 유형이면 지금 말 그대로', () => {
    const s = fitSays({ ...base, fit: 'easier', itemTypes: ['__other_type__'] }, cell)
    expect(s).toContain('같은 과제의 한 단계 쉬운 유형(')
  })
})

describe('이웃 카드 말 — 칸 실제 기출이 같은 유형이면(mix) 난도 단계라고', () => {
  it('R4-D2 처럼 규칙 표에 유형이 없어도 mix 가 절반 넘으면', () => {
    const s = fitSays({ next: false, units: 1, lessonsPerUnit: 4, fit: 'harder', itemTypes: ['blank'], mix: { share: 1, examItems: 22, types: ['blank'] } }, 'R4-D2' as CellId)
    expect(s).toContain('한 단계 어려운 난도 교재')
    expect(s).not.toContain('한 단계 어려운 유형')
  })
})
