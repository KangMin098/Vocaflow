import { describe, expect, it } from 'vitest'
import { reachAngles } from '../pip-rig'

const S = { x: 0, y: 0 }, E = { x: 0, y: 170 }, H = { x: 0, y: 310 }
/** 두 각을 준 뒤 손이 있는 자리 */
const hand = (r: { upper: number; lower: number }) => { const t = (x: number, y: number, a: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; const e = t(E.x, E.y, r.upper), h = t(H.x - E.x, H.y - E.y, r.upper + r.lower); return { x: e[0] + h[0], y: e[1] + h[1] } }
describe('팔 뻗기', () => {
  it('닿는 곳이면 손이 정확히 간다(굽는 쪽 둘 다)', () => { for (const bend of [1, -1] as const) for (const [x, y] of [[200, 100], [-150, -180], [60, 220], [-250, 90]]) { const h = hand(reachAngles(S, E, H, { x, y }, bend)); expect(h.x).toBeCloseTo(x, 3); expect(h.y).toBeCloseTo(y, 3) } })
  it('먼 곳은 그쪽으로 쭉 편다', () => { const h = hand(reachAngles(S, E, H, { x: 900, y: 0 }, 1)); expect(h.x).toBeGreaterThan(309); expect(Math.abs(h.y)).toBeLessThan(3) })
})
