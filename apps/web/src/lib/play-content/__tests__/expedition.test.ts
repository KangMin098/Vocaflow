// apps/web/src/lib/play-content/__tests__/expedition.test.ts
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { PlayGrowth } from '../growth'
import { chooseFork, cleanTrip, collectTrip, EMPTY_TRIP, forkAt, pendingFork, PLACE_SCENES, PLACE_UNLOCKS, PLACES, placeUnlock, postcardFor, souvenirShelf, startTrip, storyLine, TRIP_LENGTH, tripProgress, tripRemaining } from '../expedition'

function growth(plays: number, playDays: number): PlayGrowth {
  const s = { total: 0, today: 0, week: 0 }
  return { skills: { listen: { ...s, total: plays }, speak: s, read: s, write: s }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}

describe('expedition', () => {
  it('has 6 places with easy and hard postcards', () => {
    expect(PLACES).toHaveLength(6)
    for (const place of PLACES) { expect(place.easy.length).toBeGreaterThan(0); expect(place.hard.length).toBeGreaterThan(0) }
  })

  it('counts progress from departure by days or plays, whichever is larger', () => {
    const state = startTrip(EMPTY_TRIP, 'sound-beach', 'lumi', 2, growth(10, 3))
    expect(tripProgress(state.trip!, growth(10, 3))).toBe(0)
    expect(tripProgress(state.trip!, growth(12, 5))).toBe(2)
    expect(tripProgress(state.trip!, growth(14, 4))).toBe(4)
    expect(tripProgress(state.trip!, growth(99, 3))).toBe(TRIP_LENGTH)
    expect(tripProgress(state.trip!, growth(0, 0))).toBe(0)
  })

  it('does not overwrite a trip in progress', () => {
    const a = startTrip(EMPTY_TRIP, 'sound-beach', 'lumi', 2, growth(0, 0))
    expect(startTrip(a, 'star-sky', 'nova', 1, growth(0, 0))).toBe(a)
  })

  it('collects a postcard only when back, and keeps the album', () => {
    const a = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 1, growth(0, 0))
    expect(collectTrip(a, growth(4, 0)).card).toBeNull()
    const { state, card } = collectTrip(a, growth(5, 0))
    expect(card?.en).toBe(PLACES[0].easy[0].en)
    expect(state.trip).toBeNull()
    const b = startTrip(state, 'word-forest', 'momo', 4, growth(5, 0))
    const second = collectTrip(b, growth(5, 5))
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

describe('expedition crossroads', () => {
  it('forks are deterministic per place and step, with two different paths', () => {
    for (const place of PLACES) for (let step = 1; step <= TRIP_LENGTH; step++) {
      const a = forkAt(place.id, step)
      expect(forkAt(place.id, step)).toEqual(a)
      expect(a[0].id).not.toBe(a[1].id)
    }
  })

  it('asks a fork per progressed step and persists the choice through cleanTrip', () => {
    let state = startTrip(EMPTY_TRIP, 'story-castle', 'lumi', 2, growth(0, 0))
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
    const base = startTrip(EMPTY_TRIP, 'song-village', 'momo', 1, growth(0, 0))
    const results = ([0, 1] as const).map(choice => collectTrip(chooseFork(base, 1, choice), growth(5, 0)).card!)
    expect(results[0].en).toBe(results[1].en)
    expect(results[0].souvenir).toBe(results[1].souvenir)
    expect(results[0].stickers).toHaveLength(1)
    expect(results[1].stickers).toHaveLength(1)
    expect(results[0].pathEn).toBeTruthy()
    expect(results[0].pathEn).not.toBe(results[1].pathEn)
    expect(collectTrip(base, growth(5, 0)).card?.en).toBe(results[0].en)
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

  it('reports remaining steps', () => {
    const state = startTrip(EMPTY_TRIP, 'sound-beach', 'lumi', 2, growth(10, 3))
    expect(tripRemaining(state.trip!, growth(12, 3))).toEqual({ steps: 3, plays: 3, days: 3 })
    expect(tripRemaining(state.trip!, growth(20, 3)).steps).toBe(0)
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
    const a = startTrip(EMPTY_TRIP, 'star-sky', 'nova', 9, growth(0, 0))
    const { state, card } = collectTrip(a, growth(5, 0))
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

  it('counts souvenirs per place for the shelf, in place order', () => {
    const { state } = collectTrip(startTrip(EMPTY_TRIP, 'song-village', 'momo', 1, growth(0, 0)), growth(5, 0))
    const again = collectTrip(startTrip(state, 'song-village', 'momo', 1, growth(5, 0)), growth(10, 0)).state
    const shelf = souvenirShelf(again.album)
    expect(shelf.map(item => item.place)).toEqual(PLACES.map(place => place.id))
    expect(shelf.find(item => item.place === 'song-village')).toMatchObject({ count: 2, souvenir: '작은 종', souvenirEn: 'a little bell' })
    expect(shelf.filter(item => item.count > 0)).toHaveLength(1)
    for (const place of PLACES) expect(place.souvenirEn).toMatch(/^an? [a-z ]+$/)
  })

  it('gives a short unlock name for the small place card', () => {
    expect(placeUnlock('star-sky', growth(0, 0)).short).toBe('낱말')
    expect(placeUnlock('song-village', growth(0, 0)).short).toBe('논 날')
  })
})
