import { describe, expect, it } from 'vitest'
import { arrive, beat, keepVolume, leap, PRINCIPLE, twirl } from '../principles'

const steps = Array.from({ length: 201 }, (_, i) => i / 200)
describe('움직임의 다섯 기준', () => {
  it('처음과 끝은 쉬는 자세다: 앞뒤 자세와 이어진다', () => {
    for (const k of [0, 1]) { const b = beat(k), l = leap(k, 0.3, 0.7), w = twirl(k); expect([b.ready, b.on, b.settle, l.air, l.bend, w.turn]).toEqual([0, 0, 0, 0, 0, 0]); expect([l.sx, l.sy, w.sx]).toEqual([1, 1, 1]) }
    for (const k of [0.003, 0.997]) { expect(Math.abs(beat(k).on)).toBeLessThan(0.02); expect(beat(k).ready).toBeLessThan(0.08) }
  })
  it('예비가 먼저 오고, 갈 곳을 조금 지나쳤다 돌아와 머문다', () => {
    const r = steps.map(k => beat(k)), top = Math.max(...r.map(b => b.on)); expect(r.findIndex(b => b.ready > 0.5)).toBeLessThan(r.findIndex(b => b.on > 0.05)); expect(top).toBeGreaterThan(1.02); expect(top).toBeLessThan(1 + PRINCIPLE.over + 0.02)
    expect(r.filter(b => b.on > 0.97).length / steps.length).toBeGreaterThan(PRINCIPLE.hold) // 멈춤의 맛
  })
  it('눌리면 넓어지고 늘어나면 좁아진다. 부피는 그대로', () => { for (const v of [0.7, 0.9, 1, 1.05, 1.4]) { const s = keepVolume(v); expect(s.sx * s.sx * s.sy).toBeCloseTo(1, 6); expect(s.sy).toBeGreaterThanOrEqual(1 - PRINCIPLE.squash); expect(s.sy).toBeLessThanOrEqual(1 + PRINCIPLE.stretch) } })
  it('뛰기: 웅크림 → 떠오름 → 눌림. 발이 떨어진 동안만 뜨고, 뚝 끊기지 않는다', () => {
    const a = 0.3, b = 0.7, r = steps.map(k => leap(k, a, b)); r.forEach((l, i) => { if (steps[i] < a || steps[i] > b) expect(l.air).toBe(0) }); expect(Math.min(...r.slice(0, 60).map(l => l.sy))).toBeLessThan(0.9); expect(Math.min(...r.slice(140).map(l => l.sy))).toBeLessThan(0.92)
    expect(Math.max(...r.slice(60, 140).map(l => l.sy))).toBeGreaterThan(1.05); for (let i = 1; i < r.length; i++) expect(Math.abs(r[i].air - r[i - 1].air)).toBeLessThan(0.08)
  })
  it('휙 돌아도 종이처럼 납작해지지 않는다', () => { for (const u of steps) expect(twirl(u).sx).toBeGreaterThan(0.7) })
  it('닿기는 끝에서 정확히 1', () => { expect(arrive(1)).toBe(1); expect(arrive(0)).toBe(0) })
})
