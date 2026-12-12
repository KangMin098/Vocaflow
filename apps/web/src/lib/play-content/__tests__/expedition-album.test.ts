// apps/web/src/lib/play-content/__tests__/expedition-album.test.ts
// 탐험 앨범 접기(400번 여행 뒤에도 저장 문자열 < 30,000자 · 장수·기념품·배지·시장 번호는 그대로) · 엽서 낱말 개인화(흐려진 기억 낱말 먼저)
import { describe, expect, it } from 'vitest'
import type { PlayGrowth, Skill } from '../growth'
import {
  ALBUM_FULL, chooseFork, cleanTrip, collectTrip, dayDate, EMPTY_TRIP, expeditionBadges, packTrip, PLACE_WORDS, PLACES, POSTCARD_WORDS, postcardWordCheck,
  postcardWordLine, postcardWords, souvenirIds, souvenirShelf, startTrip, TRIP_LENGTH, type AlbumCard, type TripState,
} from '../expedition'

const SKILL_ORDER: Skill[] = ['listen', 'speak', 'read', 'write']
function grown(skills: Record<Skill, number>, playDays: number, learnedWords?: string[], knownWords?: string[]): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return {
    skills: { listen: s(skills.listen), speak: s(skills.speak), read: s(skills.read), write: s(skills.write) },
    words: { known: knownWords?.length ?? 0, learned: learnedWords?.length ?? 0, met: 0, next: 10, previous: 0 },
    listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays,
    ...(learnedWords ? { learnedWords } : {}), ...(knownWords ? { knownWords } : {}),
  }
}
/** 글자만으로 된 낱말 n개(기록에 실제로 올 법한 길이) */
function wordList(n: number): string[] {
  const base = ['tree', 'leaf', 'star', 'moon', 'book', 'castle', 'flower', 'song', 'rock', 'egg', 'apple', 'happy', 'water', 'house', 'jump']
  const out = [...base]
  for (let i = 0; out.length < n; i++) out.push(`${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + (Math.floor(i / 26) % 26))}ble`)
  return out.slice(0, n)
}

const DAY0 = 20_000

describe('expedition album folding (no endless growth)', () => {
  it('keeps the saved album under 30,000 characters after 400 trips, without losing count, souvenirs, badges or market numbers', () => {
    const learned = wordList(240)
    const known = learned.filter((_, i) => i % 3 !== 0)
    let state: TripState = EMPTY_TRIP
    let plain: TripState = EMPTY_TRIP
    const skills: Record<Skill, number> = { listen: 0, speak: 0, read: 0, write: 0 }
    let raw = ''
    for (let i = 0; i < 400; i++) {
      const day = DAY0 + i * 2
      const place = PLACES[i % PLACES.length].id
      const before = grown(skills, i)
      let next = startTrip(state, place, 'momo', 3, before, day)
      let nextPlain = startTrip(plain, place, 'momo', 3, before, day)
      for (let step = 1; step <= TRIP_LENGTH; step++) { next = chooseFork(next, step, (i + step) % 2 === 0 ? 0 : 1); nextPlain = chooseFork(nextPlain, step, (i + step) % 2 === 0 ? 0 : 1) }
      // 여행 동안 기능 두 가지를 섞어 논다(엽서 장면 컷·기념품이 실제 기록으로 정해진다)
      skills[SKILL_ORDER[i % 4]] += 3; skills[SKILL_ORDER[(i + 1) % 4]] += 2
      const after = grown(skills, i + 1, learned, known)
      const back = collectTrip(next, after, day + 1)
      const backPlain = collectTrip(nextPlain, after, day + 1)
      expect(back.card).not.toBeNull()
      expect(back.card?.n).toBe(i + 1)
      raw = JSON.stringify(packTrip(back.state))
      state = cleanTrip(JSON.parse(raw))
      plain = backPlain.state
    }
    // 저장 문자열 길이 고정 — 접지 않으면 이보다 훨씬 길다
    expect(raw.length).toBeLessThan(30_000)
    expect(JSON.stringify(plain).length).toBeGreaterThan(raw.length * 3)
    // 장수·기념품·배지·시장 기념품 번호는 줄지 않는다
    expect(state.album).toHaveLength(400)
    expect(souvenirIds(state)).toEqual(Array.from({ length: 400 }, (_, i) => i + 1))
    expect(souvenirShelf(state.album)).toEqual(souvenirShelf(plain.album))
    expect(expeditionBadges(state.album)).toEqual(expeditionBadges(plain.album))
    expect(state.album.map(card => card.souvenir)).toEqual(plain.album.map(card => card.souvenir))
    // 최근 엽서와 곳마다 가장 최근 엽서는 그대로(녹음 자리), 나머지는 곳·날짜·낱말 요약
    const full = state.album.filter(card => !card.folded)
    expect(full.length).toBeGreaterThanOrEqual(ALBUM_FULL)
    expect(full.length).toBeLessThanOrEqual(ALBUM_FULL + PLACES.length)
    for (const place of PLACES) expect([...state.album].reverse().find(card => card.place === place.id)?.folded).toBeUndefined()
    const oldest = state.album[0]
    expect(oldest).toMatchObject({ n: 1, place: plain.album[0].place, souvenirId: plain.album[0].souvenirId, day: DAY0 + 1, folded: true })
    expect(oldest.words).toEqual(plain.album[0].words?.slice(0, 2))
    // 다음 여행 번호도 이어진다(접힌 번호와 겹치지 않는다)
    const more = collectTrip(startTrip(state, 'word-forest', 'momo', 3, grown(skills, 400), DAY0 + 900), grown({ ...skills, listen: skills.listen + 5 }, 401), DAY0 + 901)
    expect(more.card?.n).toBe(401)
  })

  it('reads folded rows back, skips broken rows, and lets a full card win over a folded row with the same number', () => {
    const full: AlbumCard = { place: 'star-sky', companionId: 'momo', souvenir: '별 조각', souvenirId: 'star-piece', en: 'I see a star.', ko: '별이 보여.', n: 3 }
    const restored = cleanTrip({ trip: null, album: [full], folded: ['1|0.2|20001|tree,leaf', '2|99.0||', 'x|0.0||', '3|1.0||', '4|9.4|20010|moon', '5|0.7||', 7] })
    expect(restored.album.map(card => card.n)).toEqual([1, 4, 3])
    expect(restored.album[0]).toMatchObject({ place: 'word-forest', souvenirId: 'word-leaf', souvenir: '낱말 나뭇잎', day: 20001, words: ['tree', 'leaf'], folded: true })
    expect(restored.album[1]).toMatchObject({ place: 'moon-library', souvenirId: PLACES[9].souvenirs[4].id, words: ['moon'] })
    expect(restored.album[2]).toEqual(full)
    // 다시 저장해도 같은 모양(접힌 것은 접힌 채, 최근 것은 그대로)
    expect(cleanTrip(JSON.parse(JSON.stringify(packTrip(restored))))).toEqual(restored)
  })

  it('does not fold a small album and leaves old saves untouched in shape', () => {
    const album: AlbumCard[] = Array.from({ length: 5 }, (_, i) => ({ place: 'word-forest', companionId: 'momo', souvenir: '', en: 'Hi.', ko: '안녕.', n: i + 1 }))
    expect(packTrip({ trip: null, album })).toEqual({ trip: null, album })
    expect(packTrip({ trip: null, album, opened: ['echo-cave'] })).toEqual({ trip: null, album, opened: ['echo-cave'] })
  })

  it('turns a day number into a calendar date without reading the clock', () => {
    for (const day of [0, 59, 60, 20_000, 20_800]) {
      const at = new Date(day * 86_400_000)
      expect(dayDate(day)).toEqual({ year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, date: at.getUTCDate() })
    }
  })
})

describe('postcard words (the child’s own learned words, fading first)', () => {
  it('puts fading learned words first, place-theme words before others, from real records only', () => {
    const picked = postcardWords({ learnedWords: ['apple', 'Tree ', 'star', 'bird', '123', 'two words'], knownWords: ['apple', 'bird'] }, 'word-forest', 1)
    expect(picked).toEqual({ words: ['tree', 'star', 'bird'], mine: 3, faded: 2 })
  })

  it('falls back to the place words when there is no learned-word record, and never calls them the child’s', () => {
    const picked = postcardWords({}, 'sound-beach', 2)
    expect(picked.mine).toBe(0)
    expect(picked.faded).toBe(0)
    expect(picked.words).toHaveLength(POSTCARD_WORDS)
    for (const word of picked.words) expect(PLACE_WORDS['sound-beach']).toContain(word)
    expect(postcardWordCheck({ place: 'sound-beach', n: 2, ...picked })).toBeNull()
    expect(postcardWordLine(picked)?.en).toContain('I saw these words here')
  })

  it('does not claim fading without a known-word list, and fills short own lists with place words', () => {
    const picked = postcardWords({ learnedWords: ['apple'] }, 'star-sky', 4)
    expect(picked.words[0]).toBe('apple')
    expect(picked).toMatchObject({ mine: 1, faded: 0 })
    expect(picked.words).toHaveLength(POSTCARD_WORDS)
    expect(PLACE_WORDS['star-sky']).toContain(picked.words[1])
  })

  it('makes a one-time check on the first own word: three distinct options, the answer once, deterministic', () => {
    const card = { place: 'word-forest' as const, n: 7, words: ['tree', 'star', 'bird'], mine: 3 }
    const check = postcardWordCheck(card)!
    expect(check.target).toBe('tree')
    expect(check.options).toHaveLength(3)
    expect(new Set(check.options).size).toBe(3)
    expect(check.options.filter(word => word === 'tree')).toHaveLength(1)
    expect(postcardWordCheck(card)).toEqual(check)
    expect(postcardWordLine(card)?.en).toBe('I met my words again: tree, star, bird.')
  })

  it('writes the words, the date and the counts onto a collected postcard and keeps them through save', () => {
    const zero = { listen: 0, speak: 0, read: 0, write: 0 }
    const trip = startTrip(EMPTY_TRIP, 'story-castle', 'momo', 2, grown(zero, 0), DAY0)
    const { state, card } = collectTrip(trip, grown({ ...zero, read: 5 }, 1, ['king', 'happy', 'book'], ['happy']), DAY0 + 1)
    expect(card).toMatchObject({ day: DAY0 + 1, words: expect.arrayContaining(['king', 'book']), mine: 3, faded: 2 })
    expect(card?.words?.slice(0, 2).sort()).toEqual(['book', 'king'])
    expect(cleanTrip(JSON.parse(JSON.stringify(packTrip(state)))).album[0]).toEqual(card)
    // 날짜를 모르면(시계 전) 날짜 없이
    expect(collectTrip(trip, grown({ ...zero, read: 5 }, 1), null).card?.day).toBeUndefined()
  })
})
