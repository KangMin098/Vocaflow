// apps/web/src/lib/play-content/__tests__/expedition-pack.test.ts
// 탐험 짐 꾸리기(T9: 동료가 영어로 말한 준비물 둘 → 여섯 중 골라 담기, 틀려도 출발, 엽서 소품·이야기 줄 반영)
// · 집에 남은 손님(T10: 여행 순번으로 정해지는 다른 동료의 영어 쪽지 + 엽서 스티커, 앨범에 쌓임)
import { describe, expect, it } from 'vitest'
import { COMPANIONS } from '../companions'
import type { PlayGrowth } from '../growth'
import {
  ALBUM_FULL, cardGuest, cleanTrip, collectTrip, EMPTY_TRIP, GUEST_NOTES, GUEST_STICKERS, guestBook, metCompanionIds, PACK_ITEMS, PACK_NEEDS, PACK_OPTIONS, PACK_SLOTS, packList,
  packThing, packTrip, PLACE_SHOTS, PLACES, placeVisits, postcardPackLine, postcardShot, startTrip, storyLine, tripVisitor, type AlbumCard, type PackItem, type TripState,
} from '../expedition'

function growth(plays: number, playDays: number): PlayGrowth {
  const s = { total: 0, today: 0, week: 0 }
  return { skills: { listen: { ...s, total: plays }, speak: s, read: s, write: s }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}
const DAY0 = 20_000
const DAY1 = DAY0 + 1
const ALL: PackItem[] = PACK_ITEMS.map(item => item.id)

/** 한 번 다녀오기 — 출발(가방) → 놀이 5번 → 다음 날 엽서 */
function roundTrip(state: TripState, place: AlbumCard['place'], packed: PackItem[] | undefined, i: number, companion = 'momo') {
  const start = startTrip(state, place, companion, 2, growth(i * 5, 0), DAY0 + i * 2, packed)
  return collectTrip(start, growth(i * 5 + 5, 0), DAY0 + i * 2 + 1)
}

describe('packing before a trip (T9)', () => {
  it('packList(place, n): two set items per place said in English, six distinct options, the same every time', () => {
    const firstAt = new Set<number>()
    for (const place of PLACES) {
      const pairs = new Set<string>()
      for (let n = 0; n < 6; n++) {
        const list = packList(place.id, n)
        expect(list.need).toHaveLength(PACK_SLOTS)
        expect(new Set(list.need).size).toBe(PACK_SLOTS)
        for (const id of list.need) expect(PACK_NEEDS[place.id]).toContain(id)
        expect(list.options).toHaveLength(PACK_OPTIONS)
        expect(new Set(list.options).size).toBe(PACK_OPTIONS)
        for (const id of list.need) expect(list.options).toContain(id)
        for (const id of list.options) expect(ALL).toContain(id)
        expect(list.en).toBe(`Take your ${packThing(list.need[0]).en} and your ${packThing(list.need[1]).en}!`)
        expect(list.ko).toContain(packThing(list.need[0]).name)
        // 결정적 — 같은 곳·같은 순번이면 늘 같고, 세 번마다 돌아온다
        expect(packList(place.id, n)).toEqual(list)
        expect(packList(place.id, n + 3)).toEqual(list)
        pairs.add(list.need.join('+'))
        firstAt.add(list.options.indexOf(list.need[0]))
      }
      // 같은 곳을 다시 가면 다른 짝(세 가지)
      expect(pairs.size).toBe(3)
    }
    // 정답 그림 자리가 늘 같은 칸이 아니다
    expect(firstAt.size).toBeGreaterThan(2)
  })

  it('right items become the postcard prop and an English story line; packed items show up in the trip story', () => {
    const list = packList('sound-beach', 0)
    const bag: PackItem[] = [list.need[1], list.need[0]]
    const start = startTrip(EMPTY_TRIP, 'sound-beach', 'momo', 2, growth(0, 0), DAY0, bag)
    expect(start.trip?.packed).toEqual(bag)
    const [a, b] = bag.map(packThing)
    expect(storyLine('sound-beach', 2, '모모', start.trip!.packed)).toMatch(/^모모가 가방에서 /)
    expect(storyLine('sound-beach', 2, '모모', start.trip!.packed)).toContain(`가방에서 ${a.name}`)
    expect(storyLine('sound-beach', 2, '모모', start.trip!.packed)).toContain(a.use)
    expect(storyLine('sound-beach', 4, '모모', start.trip!.packed)).toContain(`가방에서 ${b.name}`)
    expect(storyLine('sound-beach', 3, '모모', start.trip!.packed)).not.toContain('가방에서')
    expect(storyLine('sound-beach', 2, '모모')).not.toContain('가방에서')
    const { state, card } = collectTrip(start, growth(5, 0), DAY1)
    expect(card?.packed).toEqual(bag)
    expect(postcardShot(card!, state.album)).toMatchObject({ prop: bag[0], packed: true })
    expect(postcardPackLine(card!)).toEqual({ en: `I used my ${a.en} and my ${b.en}.`, ko: expect.stringContaining(b.name) })
  })

  it('still departs with wrong items or an empty bag — the postcard keeps its default prop, nothing else changes', () => {
    const list = packList('word-forest', 0)
    const wrong = ALL.filter(id => !list.need.includes(id)).slice(0, 2)
    const start = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0, wrong)
    expect(start.trip).not.toBeNull()
    expect(start.trip?.packed).toEqual(wrong)
    expect(storyLine('word-forest', 2, '모모', start.trip!.packed)).toContain(packThing(wrong[0]).name)
    const back = collectTrip(start, growth(5, 0), DAY1)
    expect(back.card?.packed).toBeUndefined()
    expect(postcardShot(back.card!, back.state.album)).toMatchObject({ prop: PLACE_SHOTS['word-forest'][0].prop, packed: false })
    expect(postcardPackLine(back.card!)).toBeNull()
    // 짐을 안 꾸린 여행과 같은 엽서·기념품(벌 없음)
    const plain = collectTrip(startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0), growth(5, 0), DAY1).card!
    expect(back.card).toEqual(plain)
    // 하나만 맞으면 그 하나만
    const mixed = collectTrip(startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0, [wrong[0], list.need[1]]), growth(5, 0), DAY1).card!
    expect(mixed.packed).toEqual([list.need[1]])
    // 빈 가방은 [] 로 남는다(짐 꾸리기 전 옛 여행과 구별), 칸 수 넘게·모르는 물건은 담기지 않는다
    expect(startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0, []).trip?.packed).toEqual([])
    expect(startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0).trip?.packed).toBeUndefined()
    expect(startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0, ['map', 'map', 'sword' as PackItem, 'kite', 'flag']).trip?.packed).toEqual(['map', 'kite'])
  })

  it('asks for the next pair on the next visit to the same place (visit number from the album)', () => {
    const first = roundTrip(EMPTY_TRIP, 'star-sky', packList('star-sky', 0).need, 0)
    expect(placeVisits(first.state.album, 'star-sky')).toBe(1)
    const next = packList('star-sky', 1)
    expect(next.need).not.toEqual(packList('star-sky', 0).need)
    const second = roundTrip(first.state, 'star-sky', next.need, 1)
    expect(second.card?.packed).toEqual(next.need)
  })

  it('keeps the bag through save and reads old saves and junk safely', () => {
    const base = { place: 'sound-beach', companionId: 'momo', stage: 2, startDays: 0, startPlays: 0 }
    expect(cleanTrip({ trip: { ...base, packed: ['umbrella', 'umbrella', 'sword', 3, 'kite', 'map'] }, album: [] }).trip?.packed).toEqual(['umbrella', 'kite'])
    expect(cleanTrip({ trip: { ...base, packed: [] }, album: [] }).trip?.packed).toEqual([])
    expect(cleanTrip({ trip: base, album: [] }).trip).not.toHaveProperty('packed')
    expect(cleanTrip({ trip: { ...base, packed: 'umbrella' }, album: [] }).trip).not.toHaveProperty('packed')
    const cards = cleanTrip({ album: [
      { place: 'star-sky', companionId: 'x', souvenir: '', en: 'a', ko: 'b', n: 1, packed: ['lantern', 'x', 'backpack'], guest: 'lumi' },
      { place: 'star-sky', companionId: 'x', souvenir: '', en: 'a', ko: 'b', n: 2, packed: 'lantern', guest: 'stranger' },
    ] }).album
    expect(cards[0]).toMatchObject({ packed: ['lantern'], guest: 'lumi' })
    expect(cards[1]).not.toHaveProperty('packed')
    expect(cards[1]).not.toHaveProperty('guest')
    const start = startTrip(EMPTY_TRIP, 'echo-cave', 'momo', 2, growth(0, 0), DAY0, packList('echo-cave', 0).need)
    expect(cleanTrip(JSON.parse(JSON.stringify(packTrip(start))))).toEqual(start)
    const { state, card } = collectTrip(start, growth(5, 0), DAY1)
    expect(cleanTrip(JSON.parse(JSON.stringify(packTrip(state)))).album[0]).toEqual(card)
  })
})

describe('guest at home while travelling (T10)', () => {
  it('tripVisitor(trip, album, met): another met companion chosen by the trip number, no draws', () => {
    const trip = startTrip(EMPTY_TRIP, 'word-forest', 'momo', 2, growth(0, 0), DAY0).trip!
    const everyone = COMPANIONS.map(item => item.id)
    const guest = tripVisitor(trip, [], everyone)!
    expect(guest).toMatchObject({ n: 1, note: GUEST_NOTES[0], sticker: GUEST_STICKERS[0] })
    expect(guest.id).not.toBe('momo')
    expect(COMPANIONS.some(item => item.id === guest.id && item.name === guest.name)).toBe(true)
    expect(tripVisitor(trip, [], everyone)).toEqual(guest)
    // 손님은 엽서를 받는 날의 기록으로 만난 동료 중에서 — 이 기록(듣기만)으로는 모모·키코·노바를 아직 못 만났다
    const met = metCompanionIds(growth(5, 0))
    expect(met).not.toContain('momo'); expect(met).not.toContain('kiko'); expect(met).not.toContain('nova')
    const others = COMPANIONS.filter(item => item.id !== 'lumi' && met.includes(item.id))
    let state: TripState = EMPTY_TRIP
    for (let i = 0; i < 30; i++) {
      const place = PLACES[i % 6].id
      const start = startTrip(state, place, 'lumi', 2, growth(i * 5, 0), DAY0 + i * 2)
      const expected = tripVisitor(start.trip!, state.album, met)!
      expect(expected.id).toBe(others[i % others.length].id)
      expect(expected.id).not.toBe('lumi')
      expect(expected.note).toEqual(GUEST_NOTES[i % GUEST_NOTES.length])
      expect(expected.sticker).toEqual(GUEST_STICKERS[i % GUEST_STICKERS.length])
      const back = collectTrip(start, growth(i * 5 + 5, 0), DAY0 + i * 2 + 1)
      // 엽서에 붙어 앨범에 쌓인다 — 같은 손님·쪽지·스티커
      expect(back.card?.guest).toBe(expected.id)
      expect(cardGuest(back.card!)).toEqual(expected)
      // 금화를 주지 않는다(엽서에 금화 칸 없음)
      expect(Object.keys(back.card!).some(key => /coin|gold/i.test(key))).toBe(false)
      state = back.state
    }
    const book = guestBook(state.album)
    expect(book.total).toBe(30)
    expect(book.stickers.reduce((sum, item) => sum + item.count, 0)).toBe(30)
    expect(book.stickers.map(item => item.count)).toEqual(GUEST_STICKERS.map((_, k) => Array.from({ length: 30 }, (_, i) => i % GUEST_STICKERS.length).filter(i => i === k).length))
  })

  it('never sends a companion the child has not met yet; no met friend → no guest', () => {
    const trip = { companionId: 'lumi' }
    // 노는 기록이 없으면 아무도 못 만났다 — 손님 없음
    expect(metCompanionIds(growth(0, 0))).toEqual([])
    expect(tripVisitor(trip, [], [])).toBeNull()
    // 여행 떠난 동료만 만났으면 손님 없음
    expect(tripVisitor(trip, [], ['lumi'])).toBeNull()
    // 만난 동료가 하나면 늘 그 동료 — 엽서 번호가 바뀌어도 못 만난 동료는 오지 않는다
    const album: AlbumCard[] = []
    for (let n = 1; n <= 12; n++) {
      expect(tripVisitor(trip, album, ['lumi', 'momo'])!.id).toBe('momo')
      album.push({ place: 'star-sky', companionId: 'lumi', souvenir: '', en: 'a', ko: 'b', n })
    }
    // 여러 엽서 번호에 걸쳐 고른 손님은 모두 met 안 — 집합 밖 동료는 한 번도 나오지 않는다
    const met = ['dragon', 'kiko', 'sera']
    const seen = new Set<string>()
    const cards: AlbumCard[] = []
    for (let n = 1; n <= 20; n++) {
      const guest = tripVisitor({ companionId: 'kiko' }, cards, met)!
      seen.add(guest.id)
      cards.push({ place: 'star-sky', companionId: 'kiko', souvenir: '', en: 'a', ko: 'b', n })
    }
    expect([...seen].sort()).toEqual(['dragon', 'sera'])
    // 엽서를 받을 때도 같은 규칙 — 그날 기록으로 만난 동료만 엽서 손님이 된다(듣기만 했으면 모모·키코·노바는 안 온다)
    let state: TripState = EMPTY_TRIP
    for (let i = 0; i < 12; i++) {
      const back = collectTrip(startTrip(state, PLACES[i % 6].id, 'lumi', 2, growth(i * 5, 0), DAY0 + i * 2), growth(i * 5 + 5, 0), DAY0 + i * 2 + 1)
      expect(metCompanionIds(growth(i * 5 + 5, 0))).toContain(back.card!.guest)
      expect(['lumi', 'momo', 'kiko', 'nova']).not.toContain(back.card!.guest)
      state = back.state
    }
  })

  it('reads old cards without a guest, and keeps guest stickers through album folding (they only pile up)', () => {
    expect(cardGuest({ n: 1 })).toBeNull()
    expect(guestBook([{ place: 'star-sky', companionId: 'x', souvenir: '', en: 'a', ko: 'b', n: 1 }]).total).toBe(0)
    let state: TripState = EMPTY_TRIP
    for (let i = 0; i < ALBUM_FULL + PLACES.length + 6; i++) state = roundTrip(state, PLACES[i % PLACES.length].id, undefined, i).state
    const before = guestBook(state.album)
    const stored = packTrip(state)
    expect(stored.folded?.length).toBeGreaterThan(0)
    expect(stored.folded!.every(row => row.split('|').length === 5)).toBe(true)
    const restored = cleanTrip(JSON.parse(JSON.stringify(stored)))
    expect(guestBook(restored.album)).toEqual(before)
    expect(restored.album.filter(card => card.folded).every(card => typeof card.guest === 'string')).toBe(true)
    // 손님 칸이 없는 옛 접힌 줄도 그대로 읽힌다
    const old = cleanTrip({ trip: null, album: [], folded: ['1|0.2|20001|tree,leaf', '2|0.1|||nobody'] })
    expect(old.album).toHaveLength(2)
    expect(old.album.every(card => card.guest === undefined)).toBe(true)
  })
})
