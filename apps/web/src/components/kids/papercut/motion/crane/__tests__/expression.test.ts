// apps/web/src/components/kids/papercut/motion/crane/__tests__/expression.test.ts
import { describe, expect, it } from 'vitest'
import { blink, follow, listening } from '../expression'
import { bench, boatX, deck, slots } from '../cargo'

describe('조개 항구 핍의 표정', () => {
  it('대기 중에는 시선과 머리가 정면에 고정되고 눈만 깜박인다', () => {
    const atRest = listening()
    expect(atRest).toMatchObject({ dx: 0, dy: 0, pitch: 0, lid: 0, mouth: 'smile' })
    for (let ms = 0; ms <= 9000; ms += 40) {
      expect({ ...listening(ms), lid: 0 }).toEqual(atRest)
    }
    expect(listening(3590).lid).toBe(1)
    expect(listening(3800)).toEqual(atRest)
    expect(listening(7860).lid).toBe(1)
    expect(blink(40)).toBeCloseTo(.5)
  })

  it('먼저 짐을 보고 함께 시선을 올리며 손을 놓으면 웃는다', () => {
    for (const x of slots) {
      const cargo = { x, y: bench - 130 }
      expect(follow(cargo, 0, 0, 0)).toEqual(listening())
      const low = follow(cargo, .42, 0)
      const high = follow({ x, y: 310 }, 1, 0)
      expect(low.pitch).toBeGreaterThan(0)
      expect(low.dy).toBeGreaterThan(0)
      expect(high.dy).toBeLessThan(0)
      expect(high.pitch).toBeLessThan(0)
      expect(high.mouth).toBe('effort')
      expect(follow({ x: boatX, y: deck }, 0, 1).mouth).toBe('happy')
      expect(follow(cargo, 0, 0).mouth).toBe('smile')
    }
  })

  it('배가 지나갈 때 시선이 좌우를 바꾸며 이동은 3px, 고개는 4도 이내다', () => {
    expect(follow({ x: 710, y: 319 }, 0, 1).dx).toBeGreaterThan(0)
    expect(follow({ x: -265, y: 199 }, 0, 1).dx).toBeLessThan(0)
    for (const x of [-265, 0, 356, ...slots]) for (const y of [0, 319, 404, bench]) {
      const f = follow({ x, y }, .8, 0)
      expect(Math.hypot(f.dx, f.dy)).toBeLessThanOrEqual(3.000001)
      expect(Math.abs(f.pitch)).toBeLessThanOrEqual(Math.PI / 45)
    }
  })
})

