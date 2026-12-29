// apps/web/src/lib/play-content/__tests__/expedition.test.ts
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { PlayGrowth } from '../growth'
import {
  arrivalQuiz, cardSouvenir, chooseFork, cleanTrip, collectTrip, EMPTY_TRIP, expeditionBadges, forkAt, newBadges, pendingFork, PLACE_BADGES, PLACE_EN, PLACE_SCENES,
  PLACE_SHOTS, PLACE_UNLOCKS, PLACES, placeUnlock, postcardFor, postcardShot, souvenirFor, souvenirShelf, startTrip, storyLine, TRIP_LENGTH, tripDone, tripLeadSkill,
  tripProgress, tripRemaining, tripReturnLabel, tripReturnNote, WORLD_BADGE, type AlbumCard, type TripState,
} from '../expedition'

function growth(plays: number, playDays: number): PlayGrowth {
  const s = { total: 0, today: 0, week: 0 }
  return { skills: { listen: { ...s, total: plays }, speak: s, read: s, write: s }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}
/** 기능별 누적 놀이 수로 만든 성장 기록 */
function bySkill(listen: number, speak: number, read: number, write: number, playDays = 0): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { ...growth(0, playDays), skills: { listen: s(listen), speak: s(speak), read: s(read), write: s(write) } }
}
/** 출발한 날(일 번호)과 그 다음 날 — 시계를 읽지 않고 값으로 넘긴다 */
const DAY0 = 20_000
const DAY1 = DAY0 + 1

/** 모든 갈림길을 고른 상태 */
function allForks(state: TripState): TripState {
  let next = state
  for (let step = 1; step <= TRIP_LENGTH; step++) next = chooseFork(next, step, 0)
  return next
}

describe('expedition', () => {
  it('has 10 places (6 first + 4 far) with easy and hard postcards', () => {
    expect(PLACES).toHaveLength(10)
    for (const place of PLACES) { expect(place.easy.length).toBeGreaterThan(0); expect(place.hard.length).toBeGreaterThan(0) }
  })

  it('counts progress from departure by days or plays, whichever is larger', () => {
    const state = startTrip(EMPTY_TRIP, 'sound-beach', 'lumi', 2, growth(10, 3), DAY0)
    expect(tripProgress(state.trip!, growth(10, 3))).toBe(0)
    expect(tripProgress(state.trip!, growth(12, 5))).toBe(2)
    expect(tripProgress(state.trip!, growth(14, 4))).toBe(4)
    expect(tripProgress(state.trip!, growth(99, 3))).toBe(TRIP_LENGTH)
    expect(tripProgress(state.trip!, growth(0, 0))).toBe(0)
  })

  it('does not overwrite a trip in progress', () => {
    const a = startTrip(EMPTY_TRIP, 'sound-beach', 'lumi', 2, growth(0, 0), DAY0)
    expect(startTrip(a, 'star-sky', 'nova', 1, growth(0, 0), DAY0)).toBe(a)
  })

  it('collects a postcard only when back, and keeps the album', () => {
    const a = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), DAY0)
    expect(collectTrip(a, growth(4, 0), DAY1).card).toBeNull()
    const { state, card } = collectTrip(a, growth(5, 0), DAY1)
    expect(card?.en).toBe(PLACES[0].easy[0].en)
    expect(state.trip).toBeNull()
    const b = startTrip(state, 'word-forest', 'momo', 4, growth(5, 0), DAY1)
    const second = collectTrip(b, growth(5, 5), DAY1 + 1)
    expect(second.state.album).toHaveLength(2)
    expect(second.card?.en).toBe(PLACES[0].hard[1].en)
  })

  it('picks postcard difficulty by stage', () => {
    const trip = { place: 'star-sky' as const, companionId: 'nova', stage: 3, startDays: 0, startPlays: 0 }
    expect(PLACES[4].hard).toContainEqual(postcardFor(trip, 0))
    expect(PLACES[4].easy).toContainEqual(postcardFor({ ...trip, stage: 1 }, 0))
  })

  it('cleans stored values', () => {
    expect(cleanTrip(null)).toEqual(EMPTY_TRIP)
    expect(cleanTrip({ trip: { place: 'nowhere' }, album: [{ place: 'star-sky', en: 'a', ko: 'b' }, 3] })).toEqual({ trip: null, album: [{ place: 'star-sky', en: 'a', ko: 'b' }] })
  })
})

describe('expedition return time (5 plays and the next day, whichever is later)', () => {
  it('waits for the next day even after 5 plays on the departure day', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), DAY0).trip!
    expect(trip.startDay).toBe(DAY0)
    expect(tripDone(trip, growth(5, 1), DAY0)).toBe(false)
    expect(tripDone(trip, growth(5, 1), DAY1)).toBe(true)
    expect(tripDone(trip, growth(5, 1), DAY1 + 3)).toBe(true)
  })

  it('waits for 5 plays even on a later day', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), DAY0).trip!
    expect(tripDone(trip, growth(3, 2), DAY1 + 5)).toBe(false)
    expect(collectTrip({ trip, album: [] }, growth(3, 2), DAY1 + 5).card).toBeNull()
  })

  it('does not return while the day is unknown (before the clock is read)', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), DAY0).trip!
    expect(tripDone(trip, growth(5, 1), null)).toBe(false)
    expect(startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), Number.NaN)).toBe(EMPTY_TRIP)
  })

  it('keeps old saved trips (no start day) working: 5 plays bring them back without a date', () => {
    const old = cleanTrip({ trip: { place: 'sound-beach', companionId: 'momo', stage: 2, startDays: 1, startPlays: 3 }, album: [] })
    expect(old.trip?.startDay).toBeUndefined()
    expect(old.trip?.startSkills).toBeUndefined()
    expect(tripDone(old.trip!, growth(8, 1), null)).toBe(true)
    expect(tripDone(old.trip!, growth(7, 1), DAY1)).toBe(false)
    const { card } = collectTrip(old, growth(8, 1), null)
    expect(card?.souvenir).toBe('소리 조개껍데기')
    expect(card?.souvenirId).toBe('sound-shell')
    expect(card?.skill).toBeUndefined()
  })

  it('keeps start day and skills through save and drops broken values', () => {
    const state = startTrip(EMPTY_TRIP, 'story-castle', 'lumi', 2, bySkill(1, 2, 3, 4), DAY0)
    const restored = cleanTrip(JSON.parse(JSON.stringify(state)))
    expect(restored.trip).toMatchObject({ startDay: DAY0, startSkills: { listen: 1, speak: 2, read: 3, write: 4 } })
    const broken = cleanTrip({ trip: { ...state.trip, startDay: 'x', startSkills: { listen: 1 } }, album: [] })
    expect(broken.trip).not.toBeNull()
    expect(broken.trip?.startDay).toBeUndefined()
    expect(broken.trip?.startSkills).toBeUndefined()
  })

  it('tells when the companion comes back', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), DAY0).trip!
    expect(tripReturnLabel(trip, growth(2, 1), DAY0)).toBe('On the way!')
    expect(tripReturnLabel(trip, growth(5, 1), DAY0)).toBe('Sleeping over. Back soon!')
    expect(tripReturnLabel(trip, growth(2, 2), DAY1)).toBe('On the way!')
    expect(tripReturnLabel(trip, growth(5, 2), DAY1)).toBe('Back home!')
    expect(tripRemaining(trip, growth(5, 1), DAY0).wait).toBe(1)
  })

  it('computes the return note once so the banner and the map bubble agree', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0), DAY0).trip!
    const note = tripReturnNote(trip, growth(2, 2), DAY1)
    expect(note).toEqual({ steps: 3, walked: 2, wait: 0, label: 'On the way!' })
    expect(note.steps + note.walked).toBe(TRIP_LENGTH)
    expect(note.steps).toBe(TRIP_LENGTH - tripProgress(trip, growth(2, 2)))
    expect(tripReturnNote(trip, growth(5, 1), DAY0)).toMatchObject({ steps: 0, walked: TRIP_LENGTH, wait: 1, label: 'Sleeping over. Back soon!' })
    for (const g of [growth(0, 0), growth(1, 1), growth(4, 3), growth(9, 9)]) {
      for (const day of [DAY0, DAY1, null]) {
        const n = tripReturnNote(trip, g, day)
        expect(n.label).toBe(tripReturnLabel(trip, g, day))
        if (n.steps > 0) expect(n.label).toBe('On the way!') // 64차: 남은 횟수는 보이지 않는다
        else expect(n.label).not.toContain('놀이')
      }
    }
  })
})

describe('expedition souvenirs (5 kinds per place, decided without draws)', () => {
  it('has 5 kinds per place: one per skill and one special, unique ids, English names, the original kept', () => {
    const ids = new Set<string>()
    for (const place of PLACES) {
      expect(place.souvenirs).toHaveLength(5)
      expect(place.souvenirs.map(item => item.rule)).toEqual(['listen', 'speak', 'read', 'write', 'special'])
      expect(place.souvenirs.some(item => item.name === place.souvenir && item.en === place.souvenirEn)).toBe(true)
      for (const item of place.souvenirs) {
        expect(ids.has(item.id)).toBe(false); ids.add(item.id)
        expect(item.en).toMatch(/^an? [a-z ]+$/)
        expect(item.name.trim().length).toBeGreaterThan(0)
      }
    }
    expect(ids.size).toBe(50)
  })

  it('brings the souvenir of the skill played most during the trip', () => {
    const start = bySkill(10, 10, 10, 10)
    for (const [after, rule] of [[bySkill(14, 11, 10, 10), 'listen'], [bySkill(10, 14, 11, 10), 'speak'], [bySkill(11, 10, 14, 10), 'read'], [bySkill(10, 11, 10, 14), 'write']] as const) {
      const state = startTrip(EMPTY_TRIP, 'letter-mountain', 'momo', 1, start, DAY0)
      const { card } = collectTrip(state, after, DAY1)
      expect(placeOf('letter-mountain').souvenirs.find(item => item.id === card?.souvenirId)?.rule).toBe(rule)
      expect(card?.skill).toBe(rule)
      expect(card?.souvenir).toBe(cardSouvenir(card!).name)
    }
  })

  it('breaks ties toward a kind not found yet, and is deterministic', () => {
    const state = startTrip(EMPTY_TRIP, 'sound-beach', 'momo', 1, bySkill(0, 0, 0, 0), DAY0)
    const tie = bySkill(3, 3, 0, 0)
    expect(tripLeadSkill(state.trip!, tie)).toBe('listen')
    const withShell: TripState = { ...state, album: [{ place: 'sound-beach', companionId: 'momo', souvenir: '소리 조개껍데기', en: 'x', ko: 'y', n: 1 }] }
    expect(tripLeadSkill(withShell.trip!, tie, withShell.album)).toBe('speak')
    expect(souvenirFor(withShell.trip!, tie, withShell.album)).toEqual(souvenirFor(withShell.trip!, tie, withShell.album))
  })

  it('gives the special souvenir to a stage 3+ companion that took every fork, once the skill souvenir is found', () => {
    const start = bySkill(0, 0, 0, 0)
    const after = bySkill(5, 0, 0, 0)
    const first = collectTrip(allForks(startTrip(EMPTY_TRIP, 'star-sky', 'nova', 3, start, DAY0)), after, DAY1)
    expect(first.card?.souvenirId).toBe('firefly-jar')
    const second = collectTrip(allForks(startTrip(first.state, 'star-sky', 'nova', 3, start, DAY1)), after, DAY1 + 1)
    expect(second.card?.souvenirId).toBe('rainbow-comet')
    // 단계가 낮거나 갈림길을 다 고르지 않으면 같은 기능 기념품
    expect(collectTrip(allForks(startTrip(first.state, 'star-sky', 'nova', 2, start, DAY1)), after, DAY1 + 1).card?.souvenirId).toBe('firefly-jar')
    expect(collectTrip(chooseFork(startTrip(first.state, 'star-sky', 'nova', 3, start, DAY1), 1, 0), after, DAY1 + 1).card?.souvenirId).toBe('firefly-jar')
  })

  it('reads old cards as the original souvenir and keeps valid kinds through save', () => {
    const old = cleanTrip({ trip: null, album: [{ place: 'word-forest', companionId: 'momo', souvenir: '낱말 나뭇잎', en: 'I see a big tree.', ko: '큰 나무가 보여.', n: 1 }] })
    expect(cardSouvenir(old.album[0]).id).toBe('word-leaf')
    const kept = cleanTrip({ album: [{ ...old.album[0], souvenirId: 'twig-pencil', skill: 'write' }, { ...old.album[0], n: 2, souvenirId: 'sound-shell', skill: 'dance' }] })
    expect(kept.album[0]).toMatchObject({ souvenirId: 'twig-pencil', skill: 'write' })
    expect(kept.album[1].souvenirId).toBeUndefined()
    expect(kept.album[1].skill).toBeUndefined()
    expect(souvenirShelf(kept.album)[0]).toMatchObject({ found: 2, total: 5 })
  })
})

function placeOf(id: string) { return PLACES.find(place => place.id === id)! }

describe('expedition crossroads', () => {
  it('forks are deterministic per place and step, with two different paths', () => {
    for (const place of PLACES) for (let step = 1; step <= TRIP_LENGTH; step++) {
      const a = forkAt(place.id, step)
      expect(forkAt(place.id, step)).toEqual(a)
      expect(a[0].id).not.toBe(a[1].id)
    }
  })

  it('asks a fork per progressed step and persists the choice through cleanTrip', () => {
    let state = startTrip(EMPTY_TRIP, 'story-castle', 'lumi', 2, growth(0, 0), DAY0)
    expect(pendingFork(state.trip!, 0)).toBeNull()
    expect(pendingFork(state.trip!, 2)).toBe(1)
    state = chooseFork(state, 1, 1)
    expect(chooseFork(state, 1, 0)).toBe(state)
    expect(pendingFork(state.trip!, 2)).toBe(2)
    const restored = cleanTrip(JSON.parse(JSON.stringify(state)))
    expect(restored.trip?.choices?.[0]).toBe(1)
    expect(cleanTrip({ trip: { place: 'star-sky', companionId: 'x', stage: 1, startDays: 0, startPlays: 0 }, album: [] }).trip?.choices).toBeUndefined()
  })

  it('no option is worse: same postcard and souvenir, one path line and one sticker per choice', () => {
    const base = startTrip(EMPTY_TRIP, 'song-village', 'momo', 1, growth(0, 0), DAY0)
    const results = ([0, 1] as const).map(choice => collectTrip(chooseFork(base, 1, choice), growth(5, 0), DAY1).card!)
    expect(results[0].en).toBe(results[1].en)
    expect(results[0].souvenir).toBe(results[1].souvenir)
    expect(results[0].stickers).toHaveLength(1)
    expect(results[1].stickers).toHaveLength(1)
    expect(results[0].pathEn).toBeTruthy()
    expect(results[0].pathEn).not.toBe(results[1].pathEn)
    expect(collectTrip(base, growth(5, 0), DAY1).card?.en).toBe(results[0].en)
  })

  it('tells a story line per step', () => {
    expect(storyLine('word-forest', 0, '루미')).toContain('출발')
    expect(storyLine('word-forest', TRIP_LENGTH, '루미')).toContain('도착')
    expect(storyLine('word-forest', 2, '루미')).toBe(storyLine('word-forest', 2, '루미'))
  })
})

describe('expedition unlocks', () => {
  it('opens places only by real growth data', () => {
    const fresh = growth(0, 0)
    expect(placeUnlock('word-forest', fresh).open).toBe(true)
    expect(placeUnlock('sound-beach', fresh)).toMatchObject({ open: false, have: 0, need: 3, label: '놀이 3번' })
    expect(placeUnlock('sound-beach', growth(3, 0)).open).toBe(true)
    expect(placeUnlock('song-village', growth(0, 2)).open).toBe(true)
    const words = { ...fresh, words: { ...fresh.words, known: 12 } }
    expect(placeUnlock('letter-mountain', words).open).toBe(true)
    expect(placeUnlock('star-sky', words)).toMatchObject({ open: false, have: 12, need: 30 })
    expect(placeUnlock('star-sky', { ...fresh, words: { ...fresh.words, known: 99 } }).have).toBe(30)
    for (const place of PLACES) expect(PLACE_UNLOCKS[place.id]).toBeDefined()
  })

  it('reports remaining steps and nights', () => {
    const state = startTrip(EMPTY_TRIP, 'sound-beach', 'lumi', 2, growth(10, 3), DAY0)
    expect(tripRemaining(state.trip!, growth(12, 3), DAY0)).toEqual({ steps: 3, plays: 3, days: 3, wait: 1 })
    expect(tripRemaining(state.trip!, growth(20, 3), DAY1)).toMatchObject({ steps: 0, wait: 0 })
  })
})

describe('expedition photo postcards', () => {
  it('has at least 4 easy and 4 hard postcards per place, all different, each with Korean meaning', () => {
    for (const place of PLACES) {
      expect(place.easy.length).toBeGreaterThanOrEqual(4)
      expect(place.hard.length).toBeGreaterThanOrEqual(4)
      const all = [...place.easy, ...place.hard]
      expect(new Set(all.map(card => card.en)).size).toBe(all.length)
      for (const card of all) {
        expect(card.en).toMatch(/^[A-Z][A-Za-z ,']*[.!?]$/)
        expect(card.ko.trim().length).toBeGreaterThan(0)
      }
      // 쉬운 엽서는 짧게(낱말 6개 이하)
      for (const card of place.easy) expect(card.en.split(' ').length).toBeLessThanOrEqual(6)
    }
  })

  it('visits the same place again and again without repeating until the list runs out (deterministic)', () => {
    const trip = { place: 'sound-beach' as const, companionId: 'lumi', stage: 1, startDays: 0, startPlays: 0 }
    const seen = Array.from({ length: PLACES[1].easy.length }, (_, n) => postcardFor(trip, n).en)
    expect(new Set(seen).size).toBe(PLACES[1].easy.length)
    expect(postcardFor(trip, 2)).toEqual(postcardFor(trip, 2))
  })

  it('keeps the first postcards in place so earlier albums read the same', () => {
    expect(PLACES[0].easy[0].en).toBe('I see a big tree.')
    expect(PLACES[0].hard[1].en).toBe('A little bird sang in the forest.')
  })

  it('stores the companion stage on new cards and keeps old cards without it', () => {
    const a = startTrip(EMPTY_TRIP, 'star-sky', 'nova', 9, growth(0, 0), DAY0)
    const { state, card } = collectTrip(a, growth(5, 0), DAY1)
    expect(card?.stage).toBe(5)
    expect(cleanTrip(JSON.parse(JSON.stringify(state))).album[0].stage).toBe(5)
    const old = { trip: null, album: [{ place: 'word-forest', companionId: 'momo', souvenir: '낱말 나뭇잎', en: 'I see a big tree.', ko: '큰 나무가 보여.', n: 1 }] }
    const cleaned = cleanTrip(old)
    expect(cleaned.album).toHaveLength(1)
    expect(cleaned.album[0].stage).toBeUndefined()
    expect(cleanTrip({ album: [{ ...old.album[0], stage: 'big' }] }).album[0].stage).toBeUndefined()
  })

  it('uses scene art that exists in public for every place', () => {
    for (const place of PLACES) {
      const scene = PLACE_SCENES[place.id]
      expect(scene).toBeDefined()
      expect(existsSync(fileURLToPath(new URL(`../../../../public${scene.src}`, import.meta.url)))).toBe(true)
    }
  })

  it('has 2-3 compositions per place with different times of day, cycling per visit', () => {
    for (const place of PLACES) {
      const shots = PLACE_SHOTS[place.id]
      expect(shots.length).toBeGreaterThanOrEqual(2)
      expect(shots.length).toBeLessThanOrEqual(3)
      expect(new Set(shots.map(shot => shot.time)).size).toBeGreaterThanOrEqual(2)
      expect(new Set(shots.map(shot => `${shot.pose}:${shot.mood}:${shot.prop}`)).size).toBe(shots.length)
    }
    const album = [1, 2, 3, 4, 5].map(n => ({ place: (n === 2 ? 'star-sky' : 'word-forest') as 'word-forest' | 'star-sky', n }))
    const forest = album.filter(card => card.place === 'word-forest').map(card => postcardShot(card, album).index)
    expect(forest).toEqual([0, 1, 2, 0])
    expect(postcardShot(album[1], album).index).toBe(0)
    expect(postcardShot(album[2], album)).toEqual(postcardShot(album[2], album))
  })

  it('counts souvenirs per place and per kind for the shelf, in place order', () => {
    const { state } = collectTrip(startTrip(EMPTY_TRIP, 'song-village', 'momo', 1, growth(0, 0), DAY0), growth(5, 0), DAY1)
    const again = collectTrip(startTrip(state, 'song-village', 'momo', 1, growth(5, 0), DAY1), growth(10, 0), DAY1 + 1).state
    const shelf = souvenirShelf(again.album)
    expect(shelf.map(row => row.place)).toEqual(PLACES.map(place => place.id))
    const village = shelf.find(row => row.place === 'song-village')!
    expect(village).toMatchObject({ found: 1, total: 5 })
    expect(village.items.find(item => item.count > 0)).toMatchObject({ count: 2, name: '작은 종', en: 'a little bell', rule: 'listen' })
    expect(shelf.filter(row => row.found > 0)).toHaveLength(1)
    for (const place of PLACES) expect(place.souvenirEn).toMatch(/^an? [a-z ]+$/)
  })

  it('gives a short unlock name for the small place card', () => {
    expect(placeUnlock('star-sky', growth(0, 0)).short).toBe('낱말')
    expect(placeUnlock('song-village', growth(0, 0)).short).toBe('논 날')
  })
})

describe('expedition badges (derived from the album, nothing new stored)', () => {
  const card = (place: AlbumCard['place'], souvenirId: string, n: number): AlbumCard => ({ place, companionId: 'momo', souvenir: '', souvenirId, en: 'Hi.', ko: '안녕.', n })
  /** 그 곳 다섯 종을 모두 찾은 앨범 조각 */
  const fullSet = (place: AlbumCard['place'], from: number) => PLACES.find(item => item.id === place)!.souvenirs.map((item, i) => card(place, item.id, from + i))

  it('gives a place badge when all 5 souvenirs of that place are found, not before', () => {
    const four = fullSet('word-forest', 1).slice(0, 4)
    expect(expeditionBadges(four).places.find(badge => badge.place === 'word-forest')).toMatchObject({ earned: false, found: 4, total: 5 })
    const five = fullSet('word-forest', 1)
    const badges = expeditionBadges(five)
    expect(badges.places.find(badge => badge.place === 'word-forest')).toMatchObject({ earned: true, name: PLACE_BADGES['word-forest'].name })
    expect(badges.earned).toBe(1)
    expect(badges.world).toBe(false)
    // 같은 종을 여러 번 가져와도 다섯 종이 아니면 배지는 아니다
    expect(expeditionBadges([...four, ...four.map((item, i) => ({ ...item, n: 10 + i }))]).earned).toBe(0)
  })

  it('gives the World Explorer badge only with all 6 place badges', () => {
    const five = PLACES.slice(0, 5).flatMap((place, i) => fullSet(place.id, 1 + i * 5))
    expect(expeditionBadges(five)).toMatchObject({ earned: 5, world: false })
    const all = [...five, ...fullSet(PLACES[5].id, 100)]
    expect(expeditionBadges(all)).toMatchObject({ earned: 6, world: true })
    expect(WORLD_BADGE.name).toBe('세계 탐험가')
    // 저장값을 정리해 다시 읽어도 같은 배지(따로 저장하지 않고 앨범에서 셈한다)
    expect(expeditionBadges(cleanTrip(JSON.parse(JSON.stringify({ trip: null, album: all }))).album).world).toBe(true)
  })

  it('reports only badges newly earned by this postcard', () => {
    const set = fullSet('star-sky', 1)
    expect(newBadges(set.slice(0, 4), set).places.map(badge => badge.place)).toEqual(['star-sky'])
    expect(newBadges(set, [...set, card('star-sky', set[0].souvenirId!, 9)]).places).toEqual([])
    const five = PLACES.slice(0, 5).flatMap((place, i) => fullSet(place.id, 1 + i * 5))
    const last = fullSet(PLACES[5].id, 100)
    expect(newBadges([...five, ...last.slice(0, 4)], [...five, ...last])).toMatchObject({ world: true })
  })
})

describe('expedition arrival listening question', () => {
  const card = (place: AlbumCard['place'], n: number, souvenirId?: string): AlbumCard => ({ place, companionId: 'momo', souvenir: '', en: 'Hi.', ko: '안녕.', n, ...(souvenirId ? { souvenirId } : {}) })

  it('asks one question with 3 different pictures, the answer among them, deterministic per trip', () => {
    for (const place of PLACES) for (let n = 1; n <= 12; n++) {
      const quiz = arrivalQuiz(card(place.id, n, place.souvenirs[n % 5].id))
      expect(quiz.options).toHaveLength(3)
      expect(new Set(quiz.options.map(option => option.id)).size).toBe(3)
      expect(quiz.options.map(option => option.id)).toContain(quiz.answer)
      expect(arrivalQuiz(card(place.id, n, place.souvenirs[n % 5].id))).toEqual(quiz)
      expect(quiz.say).toBe(`${quiz.clue} ${quiz.question}`)
      if (quiz.kind === 'place') {
        expect(quiz.question).toBe('Where did I go?')
        expect(quiz.answer).toBe(place.id)
        expect(quiz.clue).toBe(`I went to ${PLACE_EN[place.id]}.`)
      } else {
        expect(quiz.question).toBe('What did I find?')
        expect(quiz.answer).toBe(place.souvenirs[n % 5].id)
        expect(quiz.options.every(option => place.souvenirs.some(item => item.id === option.id))).toBe(true)
        expect(quiz.clue).toBe(`I found ${place.souvenirs[n % 5].en}.`)
      }
    }
  })

  it('mixes both kinds of question and answer positions across trips', () => {
    const quizzes = PLACES.flatMap(place => Array.from({ length: 6 }, (_, i) => arrivalQuiz(card(place.id, i + 1))))
    expect(new Set(quizzes.map(quiz => quiz.kind))).toEqual(new Set(['place', 'souvenir']))
    expect(new Set(quizzes.map(quiz => quiz.options.findIndex(option => option.id === quiz.answer))).size).toBe(3)
  })

  it('reads old cards (no souvenir kind) with the original souvenir as the answer', () => {
    const quizzes = Array.from({ length: 8 }, (_, i) => arrivalQuiz(card('sound-beach', i + 1)))
    const found = quizzes.find(quiz => quiz.kind === 'souvenir')!
    expect(found.answer).toBe('sound-shell')
  })
})
