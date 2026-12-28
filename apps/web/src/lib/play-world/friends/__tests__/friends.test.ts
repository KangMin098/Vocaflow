// apps/web/src/lib/play-world/friends/__tests__/friends.test.ts
// 61차 말벗 — 레벨을 마치면 만나고, 낱말 묶음의 명단 grows_when 으로 자란다(되돌리지 않음). 명단은 정본(PLAY_WORD_FRIENDS_ROSTER.json) 서른 · 영어 이름.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cleanRoster, ROSTER, ROSTER_SCHEMA } from '../roster'
import app from '../roster.json'
// @ts-expect-error -- 스크립트(.mjs)에는 타입이 없다
import { slimRoster } from '../../../../../../../scripts/play-world/friends/make-roster.mjs'
import { friendLook, friendOnLevelFinish, friendToMeet, GROWN_MEDIAN_DAYS, grownFriends, keepGrown, metFriends, wordFriendsView, wordStabilities } from '../friends'
import { wordMemory } from '@/app/kids/_data/word-memory'

const DAY = 86400000, NOW = new Date('2026-12-29T00:00:00Z')

describe('roster', () => {
  it('real roster: 30 friends, one per level, six islands of five, English names, own word bundles', () => {
    expect(ROSTER.friends.map(f => f.level)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(ROSTER.friends.map(f => f.island)).toEqual(Array.from({ length: 30 }, (_, i) => Math.floor(i / 5) + 1))
    expect(new Set(ROSTER.friends.map(f => f.name)).size).toBe(30)
    for (const f of ROSTER.friends) { expect(f.name).toMatch(/^[A-Za-z]+$/); expect(f.words?.length).toBeGreaterThanOrEqual(5) }
    expect(ROSTER.friends[0]).toMatchObject({ level: 1, island: 1, name: 'Pip', id: 'word-friend-01' })
    expect(ROSTER.friends.find(f => f.level === 16)?.name).toBe('Bix')
    expect(ROSTER.friends.find(f => f.level === 26)?.name).toBe('Ren')
    expect('temporary' in ROSTER).toBe(false)
  })
  it('roster.json is made from the docs roster (single source)', () => {
    const doc = JSON.parse(readFileSync(resolve(__dirname, '../../../../../../../docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json'), 'utf8'))
    expect(slimRoster(doc)).toEqual(app)
    expect(cleanRoster(doc)).toEqual(ROSTER)
  })
  it('drops bad rows, keeps first per level, rejects other schemas', () => {
    const r = cleanRoster({ schema: ROSTER_SCHEMA, friends: [{ island: 1, level: 2, name: 'Ax', words: ['Cat', 'cat', ''] }, { island: 1, level: 2, name: 'Bx' }, { island: 1, level: 3, name: '토토' }, { island: 7, level: 1, name: 'D' }, { island: 2, level: 6, name: 'E' }] })
    expect(r.friends).toEqual([{ level: 2, island: 1, id: 'word-friend-02', name: 'Ax', looks: [{ image: '/kids/media/friends/friend-sound-2.webp' }, { image: '/kids/media/friends/friend-sound-2.webp' }], words: ['cat'] }])
    expect(cleanRoster({ schema: 'other@1', friends: [{ island: 1, level: 1, name: 'Ax' }] }).friends).toEqual([])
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

describe('friend growth — roster grows_when (all met + median stability ≥ 7)', () => {
  it('grows only when every bundle word was met and the median stability holds a week', () => {
    const words = ['cat', 'dog', 'sun']
    expect(friendLook(words, new Map([['cat', 8], ['dog', 7], ['sun', 1]]))).toBe(2)
    expect(friendLook(words, new Map([['cat', 30], ['dog', 6.9], ['sun', 1]]))).toBe(1)
    expect(friendLook(words, new Map([['cat', 30], ['dog', 30]]))).toBe(1)
    expect(friendLook(['a', 'b', 'c', 'd'], new Map([['a', 1], ['b', 7], ['c', 7], ['d', 9]]))).toBe(2)
    expect(friendLook(['a', 'b', 'c', 'd'], new Map([['a', 1], ['b', 6], ['c', 7], ['d', 9]]))).toBe(1)
    expect(friendLook([], new Map())).toBe(1)
    expect(GROWN_MEDIAN_DAYS).toBe(7)
  })
  it('stabilities come from FSRS word memory', () => {
    const mem = wordMemory([{ word: 'Cat', correct: true, at: new Date(NOW.getTime() - 20 * DAY) }, { word: 'Cat', correct: true, at: new Date(NOW.getTime() - 10 * DAY) }], NOW)
    const st = wordStabilities(mem)
    expect(st.get('cat')).toBeGreaterThan(0)
    expect(wordStabilities(new Map([['x', {}]])).size).toBe(0)
  })
  it('view carries the grown look per friend', () => {
    const own = cleanRoster({ schema: ROSTER_SCHEMA, friends: [{ island: 1, level: 1, name: 'Ax' }, { island: 1, level: 2, name: 'Bx' }] })
    const view = wordFriendsView(2, own, l => (l === 1 ? ['cat', 'dog'] : ['sun']), new Map([['cat', 10], ['dog', 10]]))
    expect(view.friends.map(f => f.look)).toEqual([2, 1])
    const pip = ROSTER.friends[0].words!
    expect(wordFriendsView(1, ROSTER, () => [], new Map(pip.map(w => [w, 9]))).friends[0].look).toBe(2)
  })
  it('never shrinks back: the device grown set keeps a friend grown', () => {
    const store = new Map<string, string>(), mem = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } }
    const own = cleanRoster({ schema: ROSTER_SCHEMA, friends: [{ island: 1, level: 1, name: 'Ax', words: ['cat'] }] })
    const grown = keepGrown(wordFriendsView(1, own, () => [], new Map([['cat', 10]])), mem, 'c1')
    expect(grown.friends[0].look).toBe(2)
    expect(grownFriends(mem, 'c1')).toEqual([1])
    const later = keepGrown(wordFriendsView(1, own, () => [], new Map([['cat', 2]])), mem, 'c1')
    expect(later.friends[0].look).toBe(2)
    expect(later.friends[0].image).toBe(own.friends[0].looks[1].image)
    expect(keepGrown(wordFriendsView(1, own, () => [], new Map()), mem, 'other').friends[0].look).toBe(1)
  })
})
