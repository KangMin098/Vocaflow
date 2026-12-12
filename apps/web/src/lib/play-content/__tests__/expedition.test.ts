// apps/web/src/lib/play-content/__tests__/expedition.test.ts
import { describe, expect, it } from 'vitest'
import type { PlayGrowth } from '../growth'
import { cleanTrip, collectTrip, EMPTY_TRIP, PLACES, postcardFor, startTrip, TRIP_LENGTH, tripProgress } from '../expedition'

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
