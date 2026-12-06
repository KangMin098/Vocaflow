// apps/web/src/lib/learner/__tests__/ladder-ribbon.test.ts
// 12칸 사다리 띠 모델 — 구간 범위는 겹치고, 내 점은 범위 밖에도 찍히며, 모르는 것은 줄에서 뺀다.

import { describe, expect, it } from 'vitest'

import { BAND_RANGE, LADDER_CELLS, buildLadder } from '../ladder-ribbon'

const inBand = (m: ReturnType<typeof buildLadder>) => m.cells.filter((c) => c.inBand).map((c) => c.level)

describe('buildLadder', () => {
  it('열두 칸(V0~V11)을 그린다', () => {
    const m = buildLadder({ band: null, diagnosed: false, vLevel: null })
    expect(m.cells).toHaveLength(LADDER_CELLS)
    expect(m.cells.map((c) => c.level)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  })

  it('구간 범위는 겹친다 — 미취학 V0~V2 · 초등 V1~V6 · 중등 V2~V7 · 고등 V3~V9 · 일반 전 칸', () => {
    expect(inBand(buildLadder({ band: 'preschool', diagnosed: false, vLevel: null }))).toEqual([0, 1, 2])
    expect(inBand(buildLadder({ band: 'elementary', diagnosed: false, vLevel: null }))).toEqual([1, 2, 3, 4, 5, 6])
    expect(inBand(buildLadder({ band: 'middle', diagnosed: false, vLevel: null }))).toEqual([2, 3, 4, 5, 6, 7])
    expect(inBand(buildLadder({ band: 'high', diagnosed: false, vLevel: null }))).toEqual([3, 4, 5, 6, 7, 8, 9])
    expect(inBand(buildLadder({ band: 'general', diagnosed: false, vLevel: null }))).toHaveLength(LADDER_CELLS)
    expect(BAND_RANGE.elementary[0]).toBeLessThan(BAND_RANGE.preschool[1])
  })

  it('진단 전에는 점이 없고 「내 위치 찾기」가 필요하다', () => {
    const m = buildLadder({ band: 'elementary', diagnosed: false, vLevel: 0 })
    expect(m.needsDiagnosis).toBe(true)
    expect(m.cells.some((c) => c.mine)).toBe(false)
    expect(m.line).toBe('초등')
  })

  it('V0 도 진단된 칸이다 — 점이 V0 에 찍힌다', () => {
    const m = buildLadder({ band: 'preschool', diagnosed: true, vLevel: 0 })
    expect(m.needsDiagnosis).toBe(false)
    expect(m.cells.find((c) => c.mine)?.level).toBe(0)
    expect(m.line).toBe('미취학 · V0')
  })

  it('내 점은 구간 범위 밖에도 찍힌다', () => {
    const m = buildLadder({ band: 'middle', diagnosed: true, vLevel: 9 })
    const mine = m.cells.find((c) => c.mine)
    expect(mine?.level).toBe(9)
    expect(mine?.inBand).toBe(false)
  })

  it('한 줄은 「구간 · V칸 · 할 수 있는 것」, 이름이 없으면 뺀다', () => {
    expect(
      buildLadder({ band: 'elementary', diagnosed: true, vLevel: 2, capabilityName: '짧은 문장 읽기' }).line,
    ).toBe('초등 · V2 · 짧은 문장 읽기')
    expect(buildLadder({ band: 'elementary', diagnosed: true, vLevel: 2, capabilityName: '  ' }).line).toBe('초등 · V2')
    expect(buildLadder({ band: null, diagnosed: true, vLevel: 4 }).line).toBe('V4')
  })

  it('범위 밖 값은 사다리 끝으로 붙인다', () => {
    expect(buildLadder({ band: null, diagnosed: true, vLevel: 15 }).cells.find((c) => c.mine)?.level).toBe(11)
  })
})
