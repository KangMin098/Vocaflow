import { afterEach, describe, expect, it } from 'vitest'
import { artSheet, selfAt, type Who } from '../../grow/cast'
import { companions, growInto, growsAsOne, journey, leadNow, setGrowth } from '../../grow/growth'
import { wearLayered } from '../layered-art'
import { choosePose, handOf, isPosed, type PoseArt, type Read } from '../pose-body'
import { paperOnly } from './paper'

paperOnly()

const ALL = ['idle', 'front', 'curious', 'wave', 'greet', 'talk', 'point', 'listen', 'read', 'joy', 'prepare', 'land', 'air', 'sit', 'walk-a', 'walk-b'], have = (n: string) => ALL.includes(n)
const still: Read = { l: handOf(0, 0, 1), r: handOf(0, 0, -1), crouch: 0, sit: 0, stride: 0, nod: 0, turn: 0 }
describe('자세 그림 고르기', () => {
  it('팔을 늘어뜨리면 서 있는 그림, 들면 든 그림', () => {
    expect(['idle', 'front']).toContain(choosePose(still, have).name); expect(choosePose({ ...still, r: handOf(-2, -0.4, -1) }, have).name).toBe('wave'); expect(choosePose({ ...still, l: handOf(1.8, 0.3, 1), r: handOf(-1.8, -0.3, -1) }, have).name).toBe('joy')
    expect(choosePose({ ...still, crouch: 1 }, have).name).toBe('prepare'); expect(choosePose({ ...still, sit: 1 }, have).name).toBe('sit'); expect(choosePose({ ...still, stride: 1, turn: 0.9 }, have).name).toBe('walk-a')
  })
  it('정면에서는 손만 바뀌고 옷과 가방이 뒤집히지 않는다. 고개가 오른쪽이면 왼손이라도 오른쪽을 본다', () => { const l = handOf(2, 0.4, 1); expect(choosePose({ ...still, l }, have)).toMatchObject({ name: 'wave', flip: false }); expect(choosePose({ ...still, l }, have, { name: 'idle', flip: true, swap: true }).flip).toBe(true); expect(choosePose({ ...still, l, turn: 0.6 }, have)).toMatchObject({ name: 'wave', flip: false }); expect(choosePose({ ...still, turn: -0.8 }, have).flip).toBe(true) })
  it('책 읽는 그림은 책을 읽을 때만, 가리키는 그림은 팔을 올리는 도중에 끼지 않는다', () => {
    const hold: Read = { ...still, l: [-0.12, 0.45], r: [-0.12, 0.45] }; expect(choosePose(hold, have).name).not.toBe('read'); expect(choosePose(hold, have, null, 'read').name).toBe('read')
    for (let a = 0; a <= 2; a += 0.05) expect(choosePose({ ...still, r: handOf(-a, -0.2 * a, -1), turn: 0.4 }, have).name).not.toBe('point'); expect(choosePose({ ...still, r: handOf(-1.35, -0.1, -1), point: true, turn: 0.6 }, have).name).toBe('point')
  })
  it('없는 자세는 있는 것 가운데 가까운 것으로', () => { const few = (n: string) => ['front', 'wave', 'joy'].includes(n); expect(choosePose({ ...still, stride: 1 }, few).name).toBe('front'); expect(choosePose({ ...still, l: handOf(1.4, 0.2, 1), r: handOf(-1.4, -0.2, -1), crouch: 0.8 }, few).name).toBe('joy') })
})
describe('한 아이가 자란다', () => {
  const art = { sheet: '/p.webp', pins: {}, skull: { top: 0, bottom: 1 }, foot: [0, 0], poses: {}, patches: {} } as unknown as PoseArt, three: Who[] = [1, 2, 3].map(g => selfAt('pip', g as 1 | 2 | 3))
  afterEach(() => { for (const w of three) wearLayered(w, null); setGrowth({ islandsDone: 0, levelsDone: 0 }) })
  it('세 모습의 그림이 다 오르기 전에는 지금과 같다', () => { setGrowth({ islandsDone: 3, levelsDone: 15, picks: { 1: 'pip', 2: 'rok' } }); expect(growsAsOne()).toBe(false); expect(leadNow()).toBe('rok'); expect(companions()).toEqual(['pip']); wearLayered(three[0], art); expect(growsAsOne()).toBe(false); expect(growInto(2)).toBeNull() })
  it('다 오르면 고른 아이가 그대로 자라고, 어린 저와 나란히 서지 않는다', () => { for (const w of three) wearLayered(w, art); expect(isPosed(art)).toBe(true); expect(artSheet('pip')).toBe('/p.webp'); setGrowth({ islandsDone: 5, levelsDone: 25, picks: { 1: 'pip', 2: 'rok', 3: 'vox' } }); expect(journey()).toEqual(three); expect(leadNow()).toBe(three[2]); expect(companions()).toEqual([]); expect(growInto(2)).toEqual({ from: three[0], to: three[1] }); expect(growInto(1)).toBeNull() })
})
