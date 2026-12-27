// apps/web/src/components/kids/papercut/motion/blend/__tests__/mechanism.test.ts
import { expect, it } from 'vitest'
import { hasInk } from '../../day/course-pictures'
import { axle, board, centers, insertion, inSocket, rotations, scale, slots } from '../mechanism'
import { TEETH } from '../../machine/gears'

it('세 축은 서로 반대로 같은 거리만큼 돌고 이와 골이 맞물린다', () => {
  const pitch = Math.PI * 2 / TEETH.gearL
  for (let step = 0; step <= 24; step++) {
    const [a, b, c] = rotations(step / 24)
    expect((a + b) / pitch % 1).toBeCloseTo(.5)
    expect((b + c) / pitch % 1).toBeCloseTo(.5)
    expect(a).toBeCloseTo(c)
  }
  expect(rotations(1)[0] / pitch).toBeCloseTo(6)
})

it.each([0, 1, 2])('탭과 끌기 모두 %i번 축에 내려앉는다', at => {
  for (const x of slots) for (const drag of [false, true]) {
    const y = drag ? axle - 12 : board.base
    const start = insertion(at, drag, x, y, drag ? 1.08 : 1, 0)
    expect(start.x).toBeCloseTo(x)
    expect(start.y).toBeCloseTo(y)
    expect(start.size).toBeCloseTo(drag ? 1.08 : 1)
    const end = insertion(at, drag, x, y, 1, 1)
    expect(end.x).toBeCloseTo(centers[at])
    expect(end.y).toBeCloseTo(axle)
    expect(end.size).toBeCloseTo(scale)
    expect(end.depth).toBeCloseTo(0)
    expect(Math.cos((end.angle - rotations(0)[at]) * TEETH.gearL)).toBeCloseTo(1)
    expect(inSocket(at, end.x / board.w, end.y / board.h)).toBe(true)
    expect(inSocket((at + 1) % 3, end.x / board.w, end.y / board.h)).toBe(false)
  }
})

it('한 칸이 투명하거나 가장자리 몇 점뿐이면 그림이 없는 것으로 본다', () => {
  const rgba = new Uint8ClampedArray(48 * 48 * 4)
  expect(hasInk(rgba)).toBe(false)
  rgba.fill(255, 0, 12 * 4)
  expect(hasInk(rgba)).toBe(false)
  rgba.fill(255, 0, 650 * 4)
  expect(hasInk(rgba)).toBe(true)
})
