import { describe, expect, it } from 'vitest'
import { FRIENDS, blinking, friendOf } from '../friend-rig'

describe('섬 친구', () => {
  it('조각이 온 섬에만 있다(3 은 개구리 조각을 기다린다 · 1 은 핍 혼자 · 6 은 아직)', () => { expect([1, 2, 3, 4, 5, 6].map(friendOf)).toEqual([null, 'hedgehog', null, 'squirrel', 'penguin', null]) })
  it('조각마다 부모와 그림이 있다', () => { for (const f of Object.values(FRIENDS)) for (const [n, p] of Object.entries(f.parts)) { if (p.parent) expect(f.parts[p.parent], n).toBeTruthy(); expect(f.frames[n], n).toBeTruthy() } })
  it('눈은 뜨고 있는 때가 훨씬 길다', () => { let shut = 0; for (let t = 0; t < 34; t += 0.01) if (blinking(t)) shut++; expect(shut / 3400).toBeGreaterThan(0.02); expect(shut / 3400).toBeLessThan(0.08) })
})
