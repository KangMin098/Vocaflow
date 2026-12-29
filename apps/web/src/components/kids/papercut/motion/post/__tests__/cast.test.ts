import { describe, expect, it } from 'vitest'
import { postCast } from '../scene'
describe('우체국의 친구 셋', () => {
  it('어느 진도에서도 서로 다른 셋이고, 만난 친구가 먼저다', () => { for (const n of [0, 1, 2, 3, 7, 30]) expect(new Set(postCast(n).map(a => a.friend)).size, String(n)).toBe(3); expect(postCast(7).map(a => a.friend)).toEqual(['gub', 'fen', 'dov']); expect(postCast(1)[0].friend).toBe('pip') })
})
