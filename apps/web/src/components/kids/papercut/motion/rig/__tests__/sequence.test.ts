// apps/web/src/components/kids/papercut/motion/rig/__tests__/sequence.test.ts
import { describe, it, expect } from 'vitest'
import heroes from '../heroes.json'
import { heroBeat } from '../hero-moves'
import { fxFrame, type FxName } from '../fx'
import effects from '../fx.json'

describe('배 위의 열두 벌', () => {
  it('모든 벌에 도약과 책장 넘김에 필요한 그림이 있다', () => {
    expect(Object.keys(heroes)).toHaveLength(12)
    for (const { poses } of Object.values(heroes))
      for (const tag of ['run-a','run-b','look-back','page-turn','surprise','think','carry','sleepy'])
        expect(poses).toHaveProperty(tag)
  })
  it('준비 세 장과 착지를 사이에 둔다', () => {
    expect([2.38, 2.5, 3.12, 3.21, 3.33, 3.4].map(t => heroBeat(t).pose)).toEqual(['prepare','air','land','land-up','prepare','front'])
    expect(heroBeat(3.1).lift).toBe(0)
    expect(heroBeat(2.78).lift).toBeCloseTo(134)
    expect(heroBeat(3.1).x).toBe(heroBeat(11).x)
  })
  it('열두 효과 모두 열두 장/초로 원본 끝 장까지 보여 준다', () => {
    expect(Object.keys(effects)).toHaveLength(12)
    for (const [name, info] of Object.entries(effects)) {
      expect(fxFrame(name as FxName, -1)).toBe(-1)
      expect(fxFrame(name as FxName, (info.n - 1)/12)).toBe(info.n - 1)
    }
  })
})
