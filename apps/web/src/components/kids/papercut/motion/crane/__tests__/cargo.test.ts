// apps/web/src/components/kids/papercut/motion/crane/__tests__/cargo.test.ts
import { describe, expect, it } from 'vitest'
import { approach, bay, bench, boatScale, cargo, deck, flight, release, rest, rigging, slots, stow } from '../cargo'
import { orders } from '../orders'

const pairs = orders(() => .1)
const words = pairs.flatMap(q => [q.goal, q.contrast])

describe('조개 항구 크레인', () => {
  it('짐은 손잡이에서 들리고 뱃전 안의 세 자리에 서로 겹치지 않게 들어간다', () => {
    for (const { goal, contrast } of pairs) {
      const a = cargo(goal), b = cargo(contrast)
      expect((a.width + b.width) / 2).toBeLessThan(slots[1] - slots[0])
      expect(257 + a.grip).toBeLessThan(bench - b.handle)
      expect(257 + b.grip).toBeLessThan(bench - a.handle)
    }
    for (const word of words) {
      const load = cargo(word)
      expect(load.width * boatScale).toBeLessThan(bay(1) - bay(0))
      if (load.offsets.length === 1) {
        expect(load.grip).toBeLessThan(load.handle)
        expect(load.grip).toBeGreaterThan(load.handle * .88)
      } else {
        expect(load.grip).toBeGreaterThan(load.handle)
        expect(load.offsets[1] - load.offsets[0]).toBeGreaterThan(cargo('one').width)
      }
    }
  })

  it('두 자리에서 여섯 짐을 배 세 칸으로 옮길 때 줄이 도르래보다 위로 올라가지 않는다', () => {
    function slack(x: number, y: number, scale: number) {
      const r = rigging(x, y, scale)
      return r.ropeEnd - (r.topY + 27)
    }
    expect(slack(rest.x, rest.y, 1)).toBeGreaterThan(0)
    for (const word of words) for (const slot of [0, 1]) for (const destination of [0, 1, 2]) {
      const path = Array.from({ length: 101 }, (_, i) => flight(slot, destination, word, i / 100))
      const last = path[100]
      expect(path[0]).toMatchObject({ x: slots[slot], y: 257, scale: 1 })
      expect(last.x).toBe(bay(destination))
      expect(last.scale).toBeCloseTo(boatScale)
      const landed = deck - stow - cargo(word).grip * boatScale
      expect(last.y).toBeCloseTo(landed - approach)
      expect(slack(last.x, landed - release, boatScale)).toBeGreaterThan(0)
      expect(Math.min(...path.map(f => slack(f.x, f.y, f.scale))), word).toBeGreaterThan(0)
    }
  })

  it('배에서도 크기 비율이 유지되고 한 개와 두 개의 낱개 크기는 같다', () => {
    const big = cargo('big').size, small = cargo('small').size
    expect(big * boatScale / (small * boatScale)).toBeCloseTo(big / small)
    expect(big).toBeGreaterThan(small * 1.8)
    expect(cargo('two').size).toBe(cargo('one').size)
  })
})
