// apps/web/src/lib/play-content/__tests__/expedition-far.test.ts
// 먼 곳 네 곳(낱말 사다리 해금·다시 잠기지 않음) · 엽서 장면 컷(실제 한 놀이 기능별) · 엽서 목소리(그때 vs 지금) 순수 로직
import { describe, expect, it } from 'vitest'
import type { PlayGrowth } from '../growth'
import {
  cleanTrip, collectTrip, EMPTY_TRIP, expeditionBadges, GRAND_BADGE, isPostcardVoiceMeta, keepPostcardVoices, newBadges, nextFarPlace, PLACE_BADGES, PLACE_EN,
  PLACE_SHOTS, PLACE_UNLOCKS, PLACES, placeUnlock, placeVoiceCompare, postcardVoiceKey, rememberOpened, startTrip, TRIP_CUTS, tripCuts, WORLD_PLACES,
  type AlbumCard, type PlaceId, type PostcardVoiceMeta,
} from '../expedition'

const DAY = 86_400_000
const DAY0 = 20_000
const FAR: readonly PlaceId[] = ['rainbow-garden', 'echo-cave', 'dino-valley', 'moon-library']

function grown(learned: number | undefined, known: number, playDays = 0, skills: [number, number, number, number] = [0, 0, 0, 0]): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return {
    skills: { listen: s(skills[0]), speak: s(skills[1]), read: s(skills[2]), write: s(skills[3]) },
    words: { known, ...(learned === undefined ? {} : { learned }), met: 0, next: 10, previous: 0 },
    listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays,
  }
}

describe('far places on the learned-word ladder', () => {
  it('adds 4 far places with names, 3+ composition shots, a badge, an English name and 5 souvenir kinds each', () => {
    for (const id of FAR) {
      const place = PLACES.find(item => item.id === id)!
      expect(place.name.trim().length).toBeGreaterThan(0)
      expect(PLACE_BADGES[id].en).toMatch(/^[A-Z][A-Za-z ]+$/)
      expect(PLACE_EN[id]).toMatch(/^(the )?[A-Z][A-Za-z ]+$/)
      expect(PLACE_SHOTS[id].length).toBeGreaterThanOrEqual(2)
      expect(place.souvenirs.map(item => item.rule)).toEqual(['listen', 'speak', 'read', 'write', 'special'])
      expect(place.easy.length).toBeGreaterThanOrEqual(4)
      expect(place.hard.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('opens on the learned-word ladder (60 · 150 · 300 · 600), only by learned words', () => {
    expect(FAR.map(id => PLACE_UNLOCKS[id])).toEqual([60, 150, 300, 600].map(need => ({ metric: 'words', need })))
    const at = (learned: number) => FAR.filter(id => placeUnlock(id, grown(learned, 0)).open)
    expect(at(59)).toEqual([])
    expect(at(60)).toEqual(['rainbow-garden'])
    expect(at(150)).toEqual(['rainbow-garden', 'echo-cave'])
    expect(at(300)).toHaveLength(3)
    expect(at(600)).toEqual(FAR)
    // 놀이 횟수·논 날이 많아도 낱말이 모자라면 열리지 않는다
    expect(placeUnlock('rainbow-garden', grown(10, 10, 99, [500, 0, 0, 0])).open).toBe(false)
    expect(placeUnlock('moon-library', grown(120, 0))).toMatchObject({ open: false, have: 120, need: 600, label: '기억 낱말 600개', short: '낱말' })
  })

  it('counts learned words (accumulated), so a rest that lowers known words does not lock a place', () => {
    // 쉬어서 지금 기억(known)이 줄어도 learned 는 그대로
    expect(placeUnlock('echo-cave', grown(160, 40)).open).toBe(true)
  })

  it('never locks again once opened, even if the growth record comes back lower', () => {
    let state = rememberOpened(EMPTY_TRIP, grown(320, 320, 12, [40, 10, 10, 10]))
    expect(state.opened).toEqual(expect.arrayContaining(['rainbow-garden', 'echo-cave', 'dino-valley', 'sound-beach', 'song-village', 'letter-mountain', 'story-castle', 'star-sky']))
    expect(state.opened).not.toContain('moon-library')
    expect(state.opened).not.toContain('word-forest')
    // 다음 날 기록이 낮게(예: learned 가 빠진 옛 기록) 와도 열린 채
    const lower = grown(undefined, 5, 0)
    for (const id of ['rainbow-garden', 'echo-cave', 'dino-valley'] as const) expect(placeUnlock(id, lower, state.opened).open).toBe(true)
    expect(placeUnlock('moon-library', lower, state.opened).open).toBe(false)
    // 저장했다 다시 읽어도 그대로, 알 수 없는 곳은 거른다
    state = cleanTrip(JSON.parse(JSON.stringify({ ...state, opened: [...state.opened!, 'nowhere', 'echo-cave'] })))
    expect(state.opened?.filter(id => id === 'echo-cave')).toHaveLength(1)
    expect(state.opened).not.toContain('nowhere')
    expect(placeUnlock('dino-valley', lower, state.opened).open).toBe(true)
    // 새로 열린 곳이 없으면 같은 state(저장하지 않는다)
    expect(rememberOpened(state, lower)).toBe(state)
    expect(rememberOpened(EMPTY_TRIP, grown(0, 0))).toBe(EMPTY_TRIP)
  })

  it('keeps the opened memory through starting and collecting trips', () => {
    const opened = rememberOpened(EMPTY_TRIP, grown(70, 70, 0, [5, 0, 0, 0]))
    const trip = startTrip(opened, 'rainbow-garden', 'momo', 2, grown(70, 70, 0, [5, 0, 0, 0]), DAY0)
    const back = collectTrip(trip, grown(70, 70, 0, [10, 0, 0, 0]), DAY0 + 1)
    expect(back.state.opened).toEqual(opened.opened)
    expect(back.card?.place).toBe('rainbow-garden')
  })

  it('names the next far place to aim for', () => {
    expect(nextFarPlace(grown(10, 10))).toEqual({ place: 'rainbow-garden', need: 60, have: 10 })
    expect(nextFarPlace(grown(200, 200))).toMatchObject({ place: 'dino-valley', need: 300 })
    expect(nextFarPlace(grown(10, 10), ['rainbow-garden', 'echo-cave'])).toMatchObject({ place: 'dino-valley' })
    expect(nextFarPlace(grown(999, 999))).toBeNull()
  })

  it('keeps World Explorer on the first six places and adds Grand Explorer for all ten', () => {
    expect(WORLD_PLACES).toEqual(PLACES.slice(0, 6).map(place => place.id))
    const card = (place: PlaceId, souvenirId: string, n: number): AlbumCard => ({ place, companionId: 'momo', souvenir: '', souvenirId, en: 'Hi.', ko: '안녕.', n })
    let n = 0
    const set = (id: PlaceId) => PLACES.find(place => place.id === id)!.souvenirs.map(item => card(id, item.id, ++n))
    const six = WORLD_PLACES.flatMap(set)
    expect(expeditionBadges(six)).toMatchObject({ earned: 6, world: true, grand: false })
    const nine = [...six, ...FAR.slice(0, 3).flatMap(set)]
    const all = [...nine, ...set('moon-library')]
    expect(expeditionBadges(all)).toMatchObject({ earned: 10, world: true, grand: true })
    expect(newBadges(nine, all)).toMatchObject({ world: false, grand: true })
    expect(GRAND_BADGE.name.trim().length).toBeGreaterThan(0)
  })
})

describe('postcard scene cuts follow what the child actually played on the trip', () => {
  it('has 3 cut kinds per skill with exact English sentences and Korean meaning', () => {
    const ids = new Set<string>()
    for (const kinds of Object.values(TRIP_CUTS)) {
      expect(kinds).toHaveLength(3)
      for (const kind of kinds) {
        expect(ids.has(kind.id)).toBe(false); ids.add(kind.id)
        expect(kind.en).toMatch(/^[A-Z][A-Za-z ,'-]*[.!?]$/)
        expect(kind.ko.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('records plays per skill on the new card and gives one cut per skill played, most played first', () => {
    const start = grown(0, 0, 0, [10, 10, 10, 10])
    const trip = startTrip(EMPTY_TRIP, 'echo-cave', 'momo', 2, start, DAY0)
    const { card } = collectTrip(trip, grown(0, 0, 0, [11, 10, 14, 12]), DAY0 + 1)
    expect(card?.plays).toEqual({ listen: 1, read: 4, write: 2 })
    const cuts = tripCuts(card!)
    expect(cuts.map(cut => cut.skill)).toEqual(['read', 'write', 'listen'])
    expect(cuts.map(cut => cut.plays)).toEqual([4, 2, 1])
    for (const cut of cuts) expect(TRIP_CUTS[cut.skill].map(kind => kind.id)).toContain(cut.id)
    // 결정적 — 같은 카드면 늘 같은 컷, 저장했다 다시 읽어도 같다
    expect(tripCuts(card!)).toEqual(cuts)
    const saved = cleanTrip(JSON.parse(JSON.stringify(collectTrip(trip, grown(0, 0, 0, [11, 10, 14, 12]), DAY0 + 1).state)))
    expect(tripCuts(saved.album[0])).toEqual(cuts)
  })

  it('shows only the skills really played: a listening-only trip has one listening cut', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, grown(0, 0), DAY0)
    const { card } = collectTrip(trip, grown(0, 0, 0, [5, 0, 0, 0]), DAY0 + 1)
    expect(tripCuts(card!).map(cut => cut.skill)).toEqual(['listen'])
  })

  it('varies cut kinds across trips but never draws at random', () => {
    const kinds = new Set(Array.from({ length: 12 }, (_, i) => tripCuts({ place: 'dino-valley', n: i + 1, plays: { speak: 3 } })[0].id))
    expect(kinds.size).toBeGreaterThan(1)
    expect(tripCuts({ place: 'dino-valley', n: 3, plays: { speak: 3 } })).toEqual(tripCuts({ place: 'dino-valley', n: 3, plays: { speak: 3 } }))
  })

  it('reads old cards: lead skill only, or no cut; drops broken play counts', () => {
    expect(tripCuts({ place: 'star-sky', n: 1, skill: 'write' })).toMatchObject([{ skill: 'write', plays: null }])
    expect(tripCuts({ place: 'star-sky', n: 1 })).toEqual([])
    const cleaned = cleanTrip({ album: [{ place: 'star-sky', companionId: 'x', souvenir: '', en: 'a', ko: 'b', n: 1, plays: { listen: 2, speak: -1, read: 'x', dance: 4 } }] })
    expect(cleaned.album[0].plays).toEqual({ listen: 2 })
    expect(cleanTrip({ album: [{ place: 'star-sky', en: 'a', ko: 'b', n: 1, plays: { listen: 0 } }] }).album[0].plays).toBeUndefined()
  })
})

describe('postcard read-aloud voices (device only, then vs now)', () => {
  const clip = (id: string, place: PlaceId, day: number, card = 1): PostcardVoiceMeta => ({ id, place, card, createdAt: DAY0 * DAY + day * DAY })

  it('keeps only the first and latest recording per place', () => {
    let clips: PostcardVoiceMeta[] = []
    clips = keepPostcardVoices(clips, clip('a', 'echo-cave', 0))
    clips = keepPostcardVoices(clips, clip('b', 'echo-cave', 3))
    clips = keepPostcardVoices(clips, clip('c', 'word-forest', 4))
    clips = keepPostcardVoices(clips, clip('d', 'echo-cave', 9))
    expect(clips.filter(item => item.place === 'echo-cave').map(item => item.id)).toEqual(['a', 'd'])
    expect(clips.map(item => item.id)).toContain('c')
    expect(keepPostcardVoices(clips, clip('d', 'echo-cave', 9))).toEqual(clips)
  })

  it('compares the first and latest recording of the same place with thenAndNow (7+ days apart)', () => {
    const clips = [clip('a', 'echo-cave', 0), clip('x', 'word-forest', 1), clip('d', 'echo-cave', 9)]
    expect(placeVoiceCompare(clips, 'echo-cave')).toMatchObject({ kind: 'pair', then: { id: 'a' }, now: { id: 'd' }, days: 9 })
    expect(placeVoiceCompare([clip('a', 'echo-cave', 0), clip('b', 'echo-cave', 3)], 'echo-cave')).toMatchObject({ kind: 'one', now: { id: 'b' } })
    expect(placeVoiceCompare(clips, 'word-forest')).toMatchObject({ kind: 'one', now: { id: 'x' } })
    expect(placeVoiceCompare(clips, 'moon-library')).toBeNull()
  })

  it('validates stored voice records and keys them apart from the guardian voice record', () => {
    expect(isPostcardVoiceMeta(clip('ok-1', 'dino-valley', 0, 3))).toBe(true)
    expect(isPostcardVoiceMeta({ ...clip('ok', 'dino-valley', 0), place: 'mars' })).toBe(false)
    expect(isPostcardVoiceMeta({ ...clip('bad id!', 'dino-valley', 0) })).toBe(false)
    expect(isPostcardVoiceMeta({ ...clip('ok', 'dino-valley', 0), card: 0 })).toBe(false)
    expect(postcardVoiceKey('kid-1')).not.toBe('kid-1')
  })
})
