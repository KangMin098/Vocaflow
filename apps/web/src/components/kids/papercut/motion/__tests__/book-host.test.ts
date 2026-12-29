import { describe, expect, it } from 'vitest'
import { groupOfIsland, islandOf } from '../cast/BookHost'
import { tellerOf } from '../grow/growth'
import { paperOnly } from '../rig/__tests__/paper'

paperOnly()

describe('책 곁의 이야기꾼', () => {
  it('섬 1~3 · 4~5 · 6 의 이야기는 저마다의 무리가 들려준다', () => { expect([1, 2, 3, 4, 5, 6].map(groupOfIsland)).toEqual([1, 1, 1, 2, 2, 3]) })
  it('유닛 · 영상 이름에서 섬을 읽는다', () => { expect(islandOf('i4-l16-u1')).toBe(4); expect(islandOf('unit-fit6-i6-l29-u2')).toBe(6); expect(islandOf('unit-fit3-i3-l12-u1')).toBe(3); expect(islandOf('unit-fit-my-family')).toBe(1); expect(islandOf('sky-things')).toBe(1) })
  it('아이가 고른 주인공이 앉고, 고르기 전이면 그 무리의 첫째', () => { expect(tellerOf(1, { islandsDone: 5, levelsDone: 0, picks: { 1: 'zig' } })).toBe('zig'); expect(tellerOf(2, { islandsDone: 5, levelsDone: 0, picks: { 1: 'zig' } })).toBe('bix'); expect(tellerOf(3, { islandsDone: 0, levelsDone: 0 })).toBe('ren'); expect(tellerOf(1, { islandsDone: 0, levelsDone: 0, picks: { 1: 'vox' } as never })).toBe('pip') })
})
