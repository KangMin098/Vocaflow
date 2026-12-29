import { describe, expect, it } from 'vitest'
import { BUDDY_ACTS, BUDDY_S, buddyPose, checkBuddy, type BuddyArt } from '../buddy-rig'
import { FRIEND_MS, meeting } from '../../cast/friend-scene'
import { GROW_MS, growing } from '../../cast/grow-scene'
import { groupOf, selfAt, TEMPER, WHOS } from '../../grow/cast'
import { headsTall, NEEDED_LAYERS, NEEDED_PINS, type LayeredArt } from '../layered-art'

const art: BuddyArt = { sheet: '/x.webp', size: [100, 200], pins: { sole: [50, 200], crown: [50, 0] }, grid: [2, 2], cells: '1111' }
describe('섬의 친구의 가벼운 틀', () => {
  it('빠진 것을 말해 준다', () => { expect(checkBuddy(art)).toEqual([]); expect(checkBuddy({ ...art, cells: '1' })).toHaveLength(1); expect(checkBuddy({ ...art, pins: { ...art.pins, 'eye-l': [1, 1] } })).toHaveLength(1) })
  it('다섯 몸짓은 모두 2초 안이고, 쉬는 몸에서 시작해 쉬는 몸으로 돌아온다', () => {
    for (const a of BUDDY_ACTS) { if (a === 'rest') continue; expect(BUDDY_S[a]).toBeLessThanOrEqual(2); for (const k of [0.002, 0.998]) { const p = buddyPose(a, k, 1), r = buddyPose('rest', 0, 1); for (const n of ['x', 'y', 'bend', 'lift', 'sx', 'sy'] as const) expect(Math.abs(p[n] - r[n])).toBeLessThan(0.05) } }
  })
  it('눌러도 부피는 지키고, 움직임 줄이기에서는 뛰지 않는다', () => { for (const a of BUDDY_ACTS) for (let k = 0.02; k < 1; k += 0.02) { const p = buddyPose(a, k, 0); expect(p.sx * p.sy).toBeGreaterThan(0.9); expect(p.sx * p.sy).toBeLessThan(1.1); expect(p.y).toBeLessThanOrEqual(0.02); expect(buddyPose(a, k, 3, true).y).toBe(0) } })
})
describe('같은 아이가 자란다', () => {
  it('누구든 세 모습이 하나씩 있고, 어느 모습에서 물어도 같은 아이다', () => { for (const w of WHOS) for (const g of [1, 2, 3] as const) { const s = selfAt(w, g); expect(groupOf(s)).toBe(g); expect(TEMPER[s]).toBe(TEMPER[w]); expect(selfAt(s, groupOf(w))).toBe(w) } })
  it('띠는 발에서 머리로만 오르고, 끝나면 아무것도 남지 않는다', () => { let was = 0; for (let k = 0; k <= 1.0001; k += 0.01) { const r = growing(Math.min(1, k)).rise; expect(r).toBeGreaterThanOrEqual(was - 1e-9); was = r } expect(was).toBe(1); const e = growing(1); for (const v of [e.gaze, e.press, e.spread, e.glow, e.own]) expect(Math.abs(v)).toBeLessThan(1e-6); expect(GROW_MS).toBeLessThanOrEqual(2400) })
  it('비례는 그림에서 잰다', () => { const pins = Object.fromEntries(NEEDED_PINS.map(n => [n, [500, 500] as const])); const a = { sheet: '', pins: { ...pins, crown: [500, 0], chin: [500, 200], 'sole-l': [450, 1000], 'sole-r': [550, 1000] }, layers: Object.fromEntries(NEEDED_LAYERS.map(n => [n, { frame: [0, 0, 1, 1], at: [0, 0], size: [1, 1], grid: [1, 1], cells: '1' }])), skull: { mid: 500, top: 0, bottom: 200, half: [1, 1] }, strands: {} } as unknown as LayeredArt; expect(headsTall(a)).toBeCloseTo(5) })
})
describe('친구를 만난다', () => { it('내다봄 → 알아차림 → 나옴 → 인사의 차례이고 3초 안이다', () => { expect(FRIEND_MS).toBeLessThanOrEqual(3000); expect(meeting(0.15)).toMatchObject({ notice: 0, out: 0, hi: 0 }); const m = meeting(0.27); expect(m.peek).toBe(1); expect(m.notice).toBeCloseTo(1); expect(m.out).toBe(0); expect(meeting(0.53)).toMatchObject({ out: 1, hi: 0 }) }) })
