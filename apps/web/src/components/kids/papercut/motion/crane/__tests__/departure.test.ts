// apps/web/src/components/kids/papercut/motion/crane/__tests__/departure.test.ts
import { describe, expect, it } from 'vitest'
import { validateSequence } from '../../castle/sequence'
import { DEPARTURE_PARTS, departureAt, departures, type Departure } from '../departure'

const start = { x: 715, y: 319 }
const contexts = ['learn', 'story', 'transition'] as const

describe('조개 항구 출항', () => {
  it('세 시간표에서 같은 세 부품을 실제로 부른다', () => {
    const catalog = { ...DEPARTURE_PARTS, destination: { moves: ['reveal'], uses: ['transition'] } }
    for (const use of contexts) {
      const seq = departures[use]
      expect(validateSequence(seq, catalog)).toEqual([])
      expect(seq.skippable).toBe(true)
      expect(seq.steps.every(c => c.at < seq.ms)).toBe(true)
      for (const [part, spec] of Object.entries(DEPARTURE_PARTS)) {
        expect(spec.uses).toContain(use)
        expect(seq.steps.filter(s => s.part === part)).toHaveLength(1)
      }
    }
    expect(departures.transition.ms).toBeLessThanOrEqual(800)
  })

  it.each(contexts)('%s 출항 중 수면과 거리가 이어지며 건너뛰어도 같은 끝 모습이다', (use: Departure) => {
    const { ms } = departures[use]
    const frames = Array.from({ length: 101 }, (_, i) => departureAt(use, i * ms / 100, start))
    expect(frames[0]).toEqual({ ...start, roll: 0, scale: 1, wake: 0, wave: 0, reveal: 0, lid: 0 })
    expect(Math.max(...frames.map(f => f.lid))).toBe(1)
    expect(frames[100].lid).toBe(0)
    expect(Math.max(...frames.map(f => f.wake))).toBeGreaterThan(.9)
    expect(Math.max(...frames.map(f => f.wave))).toBeGreaterThan(.5)
    expect(Math.min(...frames.map(f => f.wave))).toBeLessThan(-.5)
    frames.forEach((f, i) => {
      expect(Object.values(f).every(Number.isFinite)).toBe(true)
      expect(f.scale).toBeGreaterThan(0)
      if (i) {
        expect(f.x).toBeLessThanOrEqual(frames[i - 1].x)
        expect(f.scale).toBeLessThanOrEqual(frames[i - 1].scale)
        expect(f.reveal).toBeGreaterThanOrEqual(frames[i - 1].reveal)
      }
    })
    expect(frames[100]).toEqual(departureAt(use, ms * 2, start))
    expect(frames[100]).toMatchObject({ wave: 0, wake: 0, roll: 0, reveal: use === 'transition' ? 1 : 0 })
    if (use === 'story') expect(frames[100].x).toBeGreaterThan(0)
    else expect(frames[100].x + 225 * frames[100].scale).toBeLessThan(0)
  })
})

