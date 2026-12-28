// apps/web/src/components/kids/__tests__/play-friends-moments.test.tsx
// @vitest-environment happy-dom
// 62차 PLAY_FRIENDS — D2 의 「친구를 만나는 장면」(레벨 마침 뒤 홈)과 「자라는 장면」(섬 3 · 5 마침)을 잇는다.
// 장면 자체(Pixi)는 가짜로 바꾸고, 넘기는 값 · 한 번만 · 건너뛰기 · 줄인 움직임 · 스위치 꺼짐을 본다.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const moments: Record<string, unknown>[] = []
let reduce = false
vi.mock('next/dynamic', () => ({ default: () => (props: Record<string, unknown>) => { moments.push(props); return <button type="button" data-fake-moment aria-label="Skip" onClick={() => (props.onEnd as () => void)()} /> } }))
vi.mock('../papercut/PapercutRoot', () => ({ reducedMotion: () => reduce }))
const gates: Record<string, unknown>[] = []
vi.mock('../papercut/motion/day/UnitEndGate', () => ({ UnitEndGate: (props: Record<string, unknown>) => { gates.push(props); return <>{props.children as React.ReactNode}</> } }))

import { FriendMeet, placeholderBuddy, useFriendMeet } from '../PlayWordFriends'
import { growAt, HeroUnitEndGate, setHeroFriends } from '../PlayHeroes'
import { cleanHeroes, deviceMemory, readHeroes } from '@/lib/play-device/hero-picks'
import { WHOS } from '../papercut/motion/grow/cast'
import { wearLayered, type LayeredArt } from '../papercut/motion/rig/layered-art'
import { checkBuddy } from '../papercut/motion/rig/buddy-rig'
import type { WordFriendsView } from '@/lib/play-world/friends/friends'
import type { UnitEndMeet } from '../papercut/motion/day/UnitEndGate'

let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { moments.length = 0; gates.length = 0; reduce = false; localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
const ART = { sheet: '/x.webp' } as unknown as LayeredArt
const register = () => { for (const w of WHOS) wearLayered(w, ART) }
afterEach(async () => { await act(async () => root.unmount()); host.remove(); setHeroFriends(false); for (const w of WHOS) wearLayered(w, null) })

const view: WordFriendsView = { friends: [{ level: 1, id: 'word-friend-01', name: 'Momo', image: '/kids/media/friends/friend-sound-1.webp', look: 1 }] }
function Home({ child, v }: { child: string | null; v: WordFriendsView | undefined }) {
  const m = useFriendMeet(child, v)
  return m.meet ? <FriendMeet friend={m.meet} hero="fen" onEnd={m.onEnd} /> : null
}

describe('meeting a friend (level finish)', () => {
  it('placeholder buddy art passes the buddy rig check', () => {
    expect(checkBuddy(placeholderBuddy('/kids/media/friends/friend-sound-1.webp'))).toEqual([])
  })
  it('switch off (no friends view): no scene', async () => {
    await act(async () => root.render(<Home child="c" v={undefined} />))
    expect(host.querySelector('[data-friend-meet]')).toBeNull()
    expect(moments).toHaveLength(0)
  })
  it('switch on: D2 FriendMoment with the hero and the friend picture, once, skip on tap', async () => {
    await act(async () => root.render(<Home child="c" v={view} />))
    expect(host.querySelector('[data-friend-meet="1"]')).not.toBeNull()
    const p = moments.at(-1)!
    expect(p.hero).toBe('fen')
    expect((p.friend as { sheet: string }).sheet).toBe(view.friends[0].image)
    expect(p.reduced).toBe(false)
    expect(host.textContent ?? '').not.toMatch(/[가-힣]/)
    await act(async () => (host.querySelector('[data-fake-moment]') as HTMLButtonElement).click())
    expect(host.querySelector('[data-friend-meet]')).toBeNull()
    await act(async () => root.unmount()); root = createRoot(host)
    await act(async () => root.render(<Home child="c" v={{ ...view }} />))
    expect(host.querySelector('[data-friend-meet]')).toBeNull()
  })
  it('reduced motion is handed to the scene', async () => {
    reduce = true
    await act(async () => root.render(<FriendMeet friend={view.friends[0]} onEnd={() => {}} />))
    expect(moments.at(-1)!.reduced).toBe(true)
    expect(moments.at(-1)!.hero).toBe('pip')
  })
})

describe('hero growing (island 3 · 5 finish)', () => {
  it('growAt: empty registry → no grow step (no wrong animal)', () => {
    expect(growAt(cleanHeroes({ picks: { 1: 'fen' } }), 2)).toBeNull()
  })
  it('growAt: registered → same child, previous look → next look', () => {
    register()
    const store = cleanHeroes({ picks: { 1: 'fen' } })
    expect(growAt(store, 2)).toEqual({ from: 'fen', to: 'kol' })
    expect(growAt(store, 3)).toEqual({ from: 'kol', to: 'ren' })
    expect(growAt(store, 1)).toBeNull()
  })
  const course = { unitId: 'u' } as never
  it('switch on, empty registry: leaving island 3 shows no scene but marks the look as met', async () => {
    setHeroFriends(true)
    await act(async () => root.render(<HeroUnitEndGate child="c" course={course} enabled><i /></HeroUnitEndGate>))
    expect((gates.at(-1)!.meetAfter as (island: number) => UnitEndMeet | null)(3)).toBeNull()
    expect(readHeroes(deviceMemory(), 'c').met).toContain(2)
  })
  it('switch on, registered: leaving island 3 opens the growing scene once, then never again', async () => {
    register(); setHeroFriends(true)
    await act(async () => root.render(<HeroUnitEndGate child="c" course={course} enabled><i /></HeroUnitEndGate>))
    const meetAfter = gates.at(-1)!.meetAfter as (island: number) => UnitEndMeet | null
    const m = meetAfter(3)!
    expect(m.grow).toEqual(growAt(cleanHeroes({}), 2))
    expect(m.grow).not.toBeNull()
    expect(m.group).toBe(2)
    m.onEnd()
    expect(readHeroes(deviceMemory(), 'c').met).toContain(2)
    expect(meetAfter(3)).toBeNull()
  })
  it('switch off: leaving island 3 is the old pick-a-hero meet (no grow)', async () => {
    setHeroFriends(false)
    await act(async () => root.render(<HeroUnitEndGate child="c" course={course} enabled><i /></HeroUnitEndGate>))
    const m = (gates.at(-1)!.meetAfter as (island: number) => UnitEndMeet | null)(3)
    expect(m?.grow).toBeUndefined()
    expect(m?.group).toBe(2)
  })
})
