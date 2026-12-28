// apps/web/src/lib/play-world/friends/__tests__/friends.test.ts
// 61차 말벗 — 레벨을 마치면 만나고, 낱말 묶음의 복습 간격으로 자란다. 명단은 정본(PLAY_WORD_FRIENDS_ROSTER.json) 서른 · 영어 이름.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cleanRoster, ROSTER, ROSTER_SCHEMA } from '../roster'
import app from '../roster.json'
// @ts-expect-error -- 스크립트(.mjs)에는 타입이 없다
import { slimRoster } from '../../../../../../../scripts/play-world/friends/make-roster.mjs'
import { friendLook, friendOnLevelFinish, friendToMeet, GROWN_INTERVAL_DAYS, metFriends, reviewIntervals, wordFriendsView } from '../friends'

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
    const own = cleanRoster({ schema: ROSTER_SCHEMA, friends: [{ island: 1, level: 1, name: 'Ax' }, { island: 1, level: 2, name: 'Bx' }] })
    const view = wordFriendsView(2, own, l => (l === 1 ? ['cat', 'dog'] : ['sun']), new Map([['cat', 10], ['dog', 10]]))
    expect(view.friends.map(f => f.look)).toEqual([2, 1])
    const pip = ROSTER.friends[0].words!
    expect(wordFriendsView(1, ROSTER, () => [], new Map(pip.map(w => [w, 9]))).friends[0].look).toBe(2)
  })
})
