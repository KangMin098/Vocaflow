import { describe, expect, it } from 'vitest'
import { FRIENDS, blinking, friendOf } from '../friend-rig'

describe('섬 친구', () => {
  it('섬 2~6 에 있다(1 은 핍 혼자 — 나팔새는 건네주기만 한다)', () => { expect([1, 2, 3, 4, 5, 6].map(friendOf)).toEqual([null, 'hedgehog', 'frog', 'squirrel', 'penguin', 'owl']) })
  it('조각마다 부모와 그림이 있다', () => { for (const f of Object.values(FRIENDS)) for (const [n, p] of Object.entries(f.parts)) { if (p.parent) expect(f.parts[p.parent], n).toBeTruthy(); expect(f.frames[n], n).toBeTruthy() } })
  it('눈은 뜨고 있는 때가 훨씬 길다', () => { let shut = 0; for (let t = 0; t < 34; t += 0.01) if (blinking(t)) shut++; expect(shut / 3400).toBeGreaterThan(0.02); expect(shut / 3400).toBeLessThan(0.08) })
})
