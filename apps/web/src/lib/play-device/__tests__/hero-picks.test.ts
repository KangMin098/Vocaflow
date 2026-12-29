// apps/web/src/lib/play-device/__tests__/hero-picks.test.ts
// 고른 주인공(게시판 §78): 기기에만 · 틀린 값은 첫째 · 만남은 한 번 · 나이대는 차례만 바꾼다.
import { describe, expect, it } from 'vitest'
import { setNewHeroes } from '@/components/kids/papercut/motion/rig/layered-art'
import { castOf, firstOf } from '@/components/kids/papercut/motion/grow/cast'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { growthOf } from '@/components/kids/papercut/motion/grow/progress'
import {
  ageBandOf, cleanHeroes, doneWords, EMPTY_HEROES, growthAfterUnit, growthAtUnit, heroOf, meetAfterIsland, meetBefore, meetOnOpen, meetOrder, metThrough, readHeroes, typingFor, writeHeroes,
} from '../hero-picks'

/** 손으로 만든 저장소 — 막힌 기기도 흉내 낸다 */
const memory = (blocked = false) => { const m = new Map<string, string>(); return { m, getItem: (k: string) => { if (blocked) throw new Error('denied'); return m.get(k) ?? null }, setItem: (k: string, v: string) => { if (blocked) throw new Error('denied'); m.set(k, v) } } }
const islandsThrough = (n: number) => CURRICULUM_UNITS.filter(u => u.island <= n).map(u => u.id)

describe('hero store (device only)', () => {
  it('keeps picks, me and say per child, and nothing for another child', () => {
    const s = memory()
    const a = writeHeroes(s, 'kid-1', EMPTY_HEROES, { picks: { 1: 'zig' } })
    writeHeroes(s, 'kid-1', a, { picks: { 2: 'kol' }, me: 'zig', say: 'I have a red hat on my head.' })
    expect(readHeroes(s, 'kid-1')).toEqual({ picks: { 1: 'zig', 2: 'kol' }, me: 'zig', say: 'I have a red hat on my head.', met: [] })
    expect(readHeroes(s, 'kid-2')).toEqual(EMPTY_HEROES)
  })
  it('turns bad values into the group first, and never throws', () => {
    const s = memory()
    s.m.set('everyen-play-heroes:kid-1', JSON.stringify({ picks: { 1: 'nobody', 2: 'zig', 3: 42 }, me: 'mallory', say: 7, met: [2, 'x', 9] }))
    const got = readHeroes(s, 'kid-1')
    expect(got).toEqual({ picks: {}, met: [2] })
    expect([1, 2, 3].map(g => heroOf(got, g as 1 | 2 | 3))).toEqual(['pip', 'bix', 'ren'])
    s.m.set('everyen-play-heroes:kid-2', '{not json')
    expect(readHeroes(s, 'kid-2')).toEqual(EMPTY_HEROES)
    expect(cleanHeroes(null)).toEqual(EMPTY_HEROES)
    expect(cleanHeroes({ picks: { '3': 'wim' } }).picks).toEqual({ 3: 'wim' })
  })
  it('still answers on a device that blocks storage (this open only)', () => {
    const s = memory(true)
    expect(readHeroes(s, 'kid-1')).toEqual(EMPTY_HEROES)
    expect(writeHeroes(s, 'kid-1', EMPTY_HEROES, { picks: { 1: 'fen' } }).picks).toEqual({ 1: 'fen' })
    expect(readHeroes(null, 'kid-1')).toEqual(EMPTY_HEROES)
  })
})

describe('meet moments (show once)', () => {
  it('first open shows group 1 with nobody before it', () => {
    expect(meetOnOpen(0, EMPTY_HEROES)).toBe(1)
    expect(meetBefore(1, EMPTY_HEROES)).toEqual([])
  })
  it('a child already on island 4 with no group-2 pick sees group 2 once, then never again', () => {
    const islandsDone = growthOf(new Set(islandsThrough(3)), CURRICULUM_UNITS).islandsDone
    expect(islandsDone).toBe(3)
    expect(meetOnOpen(islandsDone, EMPTY_HEROES)).toBe(2)
    expect(meetBefore(2, EMPTY_HEROES)).toEqual(['pip'])
    // 고르지 않고 끝나도 본 표시만 남는다 — 고른 이름은 없으니 첫째(bix)
    const after = cleanHeroes({ met: metThrough(EMPTY_HEROES, 2) })
    expect(after.met).toEqual([1, 2]); expect(after.picks).toEqual({}); expect(heroOf(after, 2)).toBe('bix')
    expect(meetOnOpen(islandsDone, after)).toBeNull()
    expect(meetOnOpen(4, after)).toBeNull()
    // 고른 아이가 있어도 다시 띄우지 않는다
    expect(meetOnOpen(3, cleanHeroes({ picks: { 2: 'jot' } }))).toBeNull()
  })
  it('a child past island 5 with an empty group-3 pick sees group 3 once (group 1 and 2 count as the first)', () => {
    expect(meetOnOpen(5, cleanHeroes({ picks: { 2: 'kol' } }))).toBe(3)
    // 64차: PLAY_FRIENDS 꺼짐 = D2 전과 같다(무리마다 고른 아이). 켜짐 = tug 의 세 모습에 새 그림이 있어 한 아이가 자란다 → 무리 2 는 rok
    setNewHeroes(false)
    expect(meetBefore(3, cleanHeroes({ picks: { 1: 'tug', 2: 'kol' } }))).toEqual(['tug', 'kol'])
    try { setNewHeroes(true); expect(meetBefore(3, cleanHeroes({ picks: { 1: 'tug', 2: 'kol' } }))).toEqual(['tug', 'rok']) } finally { setNewHeroes(false) }
    expect(meetBefore(3, EMPTY_HEROES)).toEqual(['pip', 'bix'])
  })
  it('right after the leave passage: island 3 → group 2, island 5 → group 3, other islands nothing', () => {
    expect([1, 2, 3, 4, 5, 6].map(i => meetAfterIsland(i, EMPTY_HEROES))).toEqual([null, null, 2, null, 3, null])
    expect(meetAfterIsland(3, cleanHeroes({ met: [1, 2] }))).toBeNull()
  })
})

describe('age band changes only the order', () => {
  it('reads the guardian school grade; no grade keeps the set order', () => {
    expect([null, undefined, -1, 0, 1, 2, 4].map(ageBandOf)).toEqual([null, null, null, 'younger', 'younger', 'older', 'older'])
    for (const g of [1, 2, 3] as const) expect(meetOrder(g, null)).toEqual(castOf(g))
  })
  it('the same four always show, and the skip default stays the first', () => {
    for (const g of [1, 2, 3] as const) for (const band of ['younger', 'older'] as const) {
      const order = meetOrder(g, band)
      expect([...order].sort()).toEqual([...castOf(g)].sort())
      expect(firstOf(g)).toBe(castOf(g)[0])
    }
    expect(meetOrder(1, 'younger')).toEqual(['zig', 'pip', 'fen', 'tug'])
    expect(meetOrder(1, 'older')).toEqual(['tug', 'fen', 'pip', 'zig'])
    expect(meetOrder(1, 'younger')).not.toEqual(meetOrder(1, 'older'))
  })
  it('typing only for grades 3–4', () => {
    expect([null, 0, 2, 3, 4, 5].map(typingFor)).toEqual([false, false, false, true, true, false])
  })
})

describe('growth at unit end and course open', () => {
  it('finishing the last unit of island 3 makes three islands done; it never goes down', () => {
    const last3 = CURRICULUM_UNITS.filter(u => u.island === 3).at(-1)!.id
    expect(growthAfterUnit(last3, CURRICULUM_UNITS, null, { islandsDone: 0, levelsDone: 0 }).islandsDone).toBe(3)
    const known = islandsThrough(3).filter(id => id !== last3)
    expect(growthAfterUnit(last3, CURRICULUM_UNITS, known, { islandsDone: 2, levelsDone: 10 }).islandsDone).toBe(3)
    expect(growthAfterUnit('nope', CURRICULUM_UNITS, null, { islandsDone: 4, levelsDone: 20 })).toEqual({ islandsDone: 4, levelsDone: 20 })
  })
  it('opening the first unit of island 4 counts the three islands before it', () => {
    const first4 = CURRICULUM_UNITS.find(u => u.island === 4)!.id
    expect(growthAtUnit(first4, CURRICULUM_UNITS).islandsDone).toBe(3)
    expect(growthAtUnit(CURRICULUM_UNITS[0].id, CURRICULUM_UNITS)).toEqual({ islandsDone: 0, levelsDone: 0 })
  })
  it('words come from finished units only, in learned order, once each', () => {
    const one = CURRICULUM_UNITS.slice(0, 2), words = doneWords(new Set(one.map(u => u.id)), CURRICULUM_UNITS)
    expect(words.length).toBe(new Set(words).size)
    expect(words.slice(0, one[0].newWords.length)).toEqual(one[0].newWords.map(w => w.toLowerCase()))
    expect(doneWords(new Set(), CURRICULUM_UNITS)).toEqual([])
  })
})
