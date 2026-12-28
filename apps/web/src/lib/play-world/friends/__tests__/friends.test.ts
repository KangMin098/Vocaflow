// apps/web/src/lib/play-world/friends/__tests__/friends.test.ts
// 61차 말벗 — 레벨을 마치면 만나고, 낱말 묶음의 복습 간격으로 자란다. 임시 명단은 서른 · 영어 이름.
import { describe, expect, it } from 'vitest'
import { cleanRoster, ROSTER } from '../roster'
import { friendLook, friendOnLevelFinish, friendToMeet, GROWN_INTERVAL_DAYS, metFriends, reviewIntervals, wordFriendsView } from '../friends'

const DAY = 86400000, NOW = new Date('2026-12-29T00:00:00Z')

describe('roster', () => {
  it('temporary roster: 30 friends, one per level, six islands, English names', () => {
    expect(ROSTER.temporary).toBe(true)
    expect(ROSTER.friends.map(f => f.level)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(new Set(ROSTER.friends.map(f => f.island))).toEqual(new Set([1, 2, 3, 4, 5, 6]))
    for (const f of ROSTER.friends) expect(f.name).not.toMatch(/[가-힣]/)
  })
  it('drops bad rows, keeps first per level, fills second look', () => {
    const r = cleanRoster({ temporary: false, friends: [{ level: 2, island: 1, id: 'a', name: 'Ax', looks: [{ image: '/a.webp' }] }, { level: 2, island: 1, id: 'b', name: 'Bx', looks: [{ image: '/b.webp' }] }, { level: 3, island: 1, id: 'c', name: '토토', looks: [{ image: '/c.webp' }] }, { level: 31, island: 7, id: 'd', name: 'D', looks: [] }] })
    expect(r.temporary).toBe(false)
    expect(r.friends).toEqual([{ level: 2, island: 1, id: 'a', name: 'Ax', looks: [{ image: '/a.webp' }, { image: '/a.webp' }] }])
  })
})

describe('friend met on level finish', () => {
  it('finishing level n meets friend n; no new level, no friend', () => {
    expect(friendOnLevelFinish(0, 1, ROSTER)?.level).toBe(1)
    expect(friendOnLevelFinish(6, 7, ROSTER)?.island).toBe(2)
    expect(friendOnLevelFinish(3, 3, ROSTER)).toBeNull()
    expect(metFriends(4, ROSTER).map(f => f.level)).toEqual([1, 2, 3, 4])
  })
  it('home meets the newest unseen friend once', () => {
    const view = wordFriendsView(3, ROSTER, () => [], new Map())
    expect(friendToMeet(view, [])?.level).toBe(3)
    expect(friendToMeet(view, [1, 2, 3])).toBeNull()
  })
})

describe('friend growth from review intervals', () => {
  it('grows when half the bundle holds a week or more', () => {
    const words = ['cat', 'dog', 'sun', 'cup']
    expect(friendLook(words, new Map([['cat', 8], ['dog', 7]]))).toBe(2)
    expect(friendLook(words, new Map([['cat', 30], ['dog', 6.9]]))).toBe(1)
    expect(friendLook([], new Map())).toBe(1)
  })
  it('interval = due minus last meeting, from FSRS memory', () => {
    const at = new Date(NOW.getTime() - 2 * DAY)
    const iv = reviewIntervals([{ word: 'Cat', at: new Date(at.getTime() - 5 * DAY) }, { word: 'Cat', at }], new Map([['Cat', { due: new Date(at.getTime() + 9 * DAY) }]]), NOW)
    expect(iv.get('cat')).toBe(9)
    expect(iv.get('cat')! >= GROWN_INTERVAL_DAYS).toBe(true)
  })
  it('view carries the grown look per friend', () => {
    const view = wordFriendsView(2, ROSTER, l => (l === 1 ? ['cat', 'dog'] : ['sun']), new Map([['cat', 10], ['dog', 10]]))
    expect(view.friends.map(f => f.look)).toEqual([2, 1])
  })
})
