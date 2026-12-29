// apps/web/src/lib/play-world/friends/__tests__/hero-looks.test.ts
// 61차 주인공 — 모습은 섬 수에서 셈하고, 저장된 picks 는 첫 모습의 고른 아이로 읽는다.
import { describe, expect, it } from 'vitest'
import { castOf, TEMPER } from '@/components/kids/papercut/motion/grow/cast'
import { cleanHeroes } from '@/lib/play-device/hero-picks'
import { heroName } from '@/components/kids/papercut/motion/cast/hero-name'
import { firstLookOf, grownAs, grownPicks, heroNameOf, heroNow, leadName, lookAt, pickOnOpen, setHeroNames } from '../hero-looks'

describe('look from island', () => {
  it('islands 1–3 cute · 4–5 brave · 6 and open sea cool', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(lookAt)).toEqual([1, 1, 1, 2, 2, 3, 3])
  })
  it('the same child grows: every look keeps the temper', () => {
    for (const w of castOf(1)) for (const l of [1, 2, 3] as const) expect(TEMPER[grownAs(w, l)]).toBe(TEMPER[w])
    expect(heroNow({ 1: 'zig' }, 0)).toBe('zig')
    expect(heroNow({ 1: 'zig' }, 3)).toBe(grownAs('zig', 2))
    expect(heroNow({ 1: 'zig' }, 6)).toBe(grownAs('zig', 3))
  })
})

describe('saved picks read as first look (no migration)', () => {
  it('picks[1] wins', () => { expect(firstLookOf(cleanHeroes({ picks: { 1: 'fen', 2: 'rok' } }).picks)).toBe('fen') })
  it('a child who only picked in a later group keeps that temper as first look', () => {
    const store = cleanHeroes({ picks: { 2: 'rok' }, met: [1, 2] })
    expect(firstLookOf(store.picks)).toBe(grownAs('rok', 1))
    expect(TEMPER[firstLookOf(store.picks)!]).toBe('brave')
    expect(grownPicks(store.picks)[2]).toBe('rok')
  })
  it('nothing saved → no pick yet, picker opens once; first child as default', () => {
    expect(firstLookOf({})).toBeNull()
    expect(pickOnOpen({}, [])).toBe(1)
    expect(pickOnOpen({}, [1])).toBeNull()
    expect(pickOnOpen({ 2: 'kol' }, [])).toBeNull()
    expect(grownPicks({})[1]).toBe(castOf(1)[0])
  })
})

describe('62차 hero names (Kit · Jun · Ari · Mo)', () => {
  it('four first-look choices get four different names; grown looks keep the name', () => {
    expect(castOf(1).map(heroNameOf).sort()).toEqual(['Ari', 'Jun', 'Kit', 'Mo'])
    expect(heroNameOf('pip')).toBe('Kit')
    for (const w of castOf(1)) for (const l of [2, 3] as const) expect(heroNameOf(grownAs(w, l))).toBe(heroNameOf(w))
  })
  it('leadName follows the switch: off keeps today’s names, on uses the hero names', () => {
    setHeroNames(false)
    expect(leadName('tug')).toBe('Tug')
    setHeroNames(true)
    expect(leadName('tug')).toBe('Jun')
    expect(heroName('pip')).toBe('Kit')
    setHeroNames(false)
    expect(heroName('pip')).toBe('Pip') // 64차: 꺼져도 아이 화면 이름은 영어(994cb5d337)
  })
})
