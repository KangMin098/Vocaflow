// apps/web/src/lib/learner/__tests__/wayfinder-unavailable.test.ts
//
// 처방(prescribe_today) 계산이 실패한 **진단된** 학습자에게 나침반 「지금」이 「진단 시작」을 내밀지 않는다.
//   처방 실패면 오늘 블록이 비어(wayfinder-query) 기존 분기 `!isDiagnosed || blocks.length === 0` 이
//   미진단과 같은 국면으로 떨어졌다 — 이미 진단한 학습자를 /diagnostic 으로 다시 보냈다.
//   셸 띠(CompassRibbon)와 허브 히어로 첫 알약이 같은 모델을 그린다.

import { describe, expect, it } from 'vitest'

import { computeReach } from '../reach-math'
import { forecastMemory } from '../memory-forecast'
import { buildWayfinder, type WayfinderInput } from '../wayfinder'

const BOOKS_BY_LEVEL = [0, 0, 10, 9, 1, 2, 15, 88, 149, 38, 0, 0]

function input(o: Partial<WayfinderInput>): WayfinderInput {
  return {
    blocks: [],
    isDiagnosed: true,
    pathname: '/hub',
    reach: computeReach(BOOKS_BY_LEVEL, 312, 7),
    forecast: forecastMemory([], new Date('2026-11-03T00:00:00Z'), 7),
    past: { activeDays: 3, prevActiveDays: 2, streak: 2 },
    counts: { attention: 4, fresh: 8 },
    ...o,
  }
}

describe('처방 실패(unavailable) · 진단됨 → 진단으로 보내지 않는다', () => {
  it('국면은 미진단이 아니고, 지금은 진단 시작이 아니며, 실패를 말하고 읽을거리로 잇는다', () => {
    const m = buildWayfinder(input({ unavailable: true }))
    expect(m.phase).not.toBe('undiagnosed')
    expect(m.now.href).not.toBe('/diagnostic')
    expect(m.now.cta).not.toContain('진단')
    expect(m.now.headline).toContain('불러오지 못했어요')
    expect(m.now.href).toBe('/library/scripts')
    expect(m.steps).toEqual([])
  })
})

describe('그대로', () => {
  it('미진단(처방 실패여도) → 진단 시작', () => {
    const m = buildWayfinder(input({ isDiagnosed: false, reach: computeReach(BOOKS_BY_LEVEL, 312, null), unavailable: true }))
    expect(m.phase).toBe('undiagnosed')
    expect(m.now.href).toBe('/diagnostic')
  })
  it('미진단 · 처방 정상 → 진단 시작', () => {
    expect(buildWayfinder(input({ isDiagnosed: false, reach: computeReach(BOOKS_BY_LEVEL, 312, null) })).now.href).toBe('/diagnostic')
  })
})
