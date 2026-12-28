// apps/web/src/lib/play-content/__tests__/scope.test.ts
import { describe, expect, it } from 'vitest'
import { carryOver, koreanChildText, nextAppVerdict, openSeaDay, openSeaEntrance, openSeaState, placeStart, readingStages, schoolWordCoverage, zoneAgeLine, zoneScope, ZONES, SCHOOL_COVERAGE_MIN_WORDS } from '../scope'

describe('scope — PLAY_SCOPE_KR_DESIGN', () => {
  it('P1 islands carry the Korean real-life ages (not school grades)', () => {
    expect(zoneScope(1).ageKo).toBe('5~6세')
    expect(zoneScope(6).ageKo).toBe('초2~3')
    expect(zoneScope('open-sea').aheadKo).toBe('초1~3')
    expect(zoneAgeLine(3)).toBe('보통 7세~초1 · 일찍 시작하면 6세')
    expect(ZONES).toHaveLength(7)
  })
  it('P4 Korean child text only from island 4 (one place)', () => {
    expect([1, 2, 3].map(koreanChildText)).toEqual([false, false, false])
    expect([4, 5, 6, 'open-sea' as const].map(koreanChildText)).toEqual([true, true, true, true])
    expect(koreanChildText(null)).toBe(false)
  })
  it('P3 open sea closed without books — a closed sign, no day, start stays on island 6', () => {
    const closed = openSeaState(0)
    expect(closed).toEqual({ open: false, reason: 'no-books' })
    expect(openSeaDay(closed)).toEqual([])
    expect(placeStart(6, true, closed)).toBe(6)
    const open = openSeaState(3)
    expect(openSeaDay(open)).toEqual(['today-book', 'meet-again'])
    expect(placeStart(6, true, open)).toBe('open-sea')
    expect(placeStart(4, true, open)).toBe(4)
    expect(placeStart(1, false, open)).toBe(1)
  })
  it('P2 reading stage only from finished reads; not enough → null (아직 재지 않음)', () => {
    expect(readingStages([{ bookId: 'a', readMode: 'alone', storyLevel: 1 }, { bookId: 'b', readMode: 'listen', storyLevel: 2 }])).toBeNull()
    expect(readingStages([{ bookId: 'a', readMode: 'walk', storyLevel: 1 }, { bookId: 'b', readMode: 'walk', storyLevel: 1 }, { bookId: 'c', readMode: 'alone', storyLevel: 1 }])).toBeNull()
    expect(readingStages([
      { bookId: 'a', readMode: 'alone', storyLevel: 1 }, { bookId: 'b', readMode: 'echo', storyLevel: 2 }, { bookId: 'c', readMode: 'listen', storyLevel: 3 },
    ])).toEqual([{ stage: 'alone', storyLevel: 1 }, { stage: 'together', storyLevel: 2 }, { stage: 'listen', storyLevel: 3 }])
    // 책 단계를 모르면 수준을 지어내지 않는다
    expect(readingStages([{ bookId: 'a', readMode: 'alone', storyLevel: null }, { bookId: 'b', readMode: 'alone', storyLevel: null }, { bookId: 'c', readMode: 'alone', storyLevel: null }])).toEqual([{ stage: 'alone', storyLevel: null }])
  })
  it('P2 school-word coverage only from remembered words, with a floor', () => {
    const list = Array.from({ length: 100 }, (_, i) => `w${i}`)
    expect(schoolWordCoverage([], ['w1'])).toBeNull()
    expect(schoolWordCoverage(list, list.slice(0, SCHOOL_COVERAGE_MIN_WORDS - 1))).toBeNull()
    expect(schoolWordCoverage(list, [...list.slice(0, 25), 'not-in-list', 'W1'])).toEqual({ known: 25, total: 100, share: 25 })
  })
  it('P5 next-app verdict — grade from guardian only, advice not force', () => {
    expect(nextAppVerdict({ schoolGrade: null, finishedIsland6: true, readingSuggestPassed: true })).toEqual({ show: false, because: 'grade-unknown' })
    expect(nextAppVerdict({ schoolGrade: 2, finishedIsland6: true, readingSuggestPassed: true }).show).toBe(false)
    expect(nextAppVerdict({ schoolGrade: 3, finishedIsland6: true, readingSuggestPassed: false })).toEqual({ show: true, because: 'island6' })
    expect(nextAppVerdict({ schoolGrade: 4, finishedIsland6: false, readingSuggestPassed: true })).toEqual({ show: true, because: 'reading' })
    expect(nextAppVerdict({ schoolGrade: 4, finishedIsland6: false, readingSuggestPassed: false }).show).toBe(false)
  })
  it('P5 carry-over: words, finished books, stairs — deduped', () => {
    const out = carryOver({ words: [{ word: 'Cat', stability: 3, lastAt: null }, { word: 'cat', stability: 4, lastAt: '2026-12-01T00:00:00.000Z' }], finishedBookIds: ['a', 'b', 'a'], stairs: { listen: 2, read: 1, speak: 0, write: 0 } })
    expect(out.words).toEqual([{ word: 'cat', stability: 4, lastAt: '2026-12-01T00:00:00.000Z' }])
    expect(out.books).toEqual(['a', 'b'])
    expect(out.schema).toBe('vocaflow/play-carry@1')
  })
})

describe('계약 판 5 읽기(S2 수 클립 · S5 book_count)', () => {
  it('countClipSrc uses only indexed count/1-<n> clips, else null (text only)', async () => {
    const { countClipSrc } = await import('../voice')
    const voice = { swap: {}, cheers: {}, revision: 'voice-g1', clips: { 'count/1-3': { sha256: 'a'.repeat(64) } } } as unknown as Parameters<typeof countClipSrc>[1]
    expect(countClipSrc(3, voice)).toBe('/kids/media/voice-g1/count/1-3.wav')
    expect(countClipSrc(4, voice)).toBeNull()
    expect(countClipSrc(0, voice)).toBeNull()
    expect(countClipSrc(21, voice)).toBeNull()
  })
})

describe('열린 바다 들머리(빈 책장)', () => {
  const islands = Array.from({ length: 6 }, (_, i) => ({ levels: [{ unitIds: [`i${i + 1}-a`, `i${i + 1}-b`] }] }))
  it('섬 6 유닛을 모두 마치면 책이 없어도 연다', () => {
    expect(openSeaEntrance(islands, ['i6-a'])).toBe(false)
    expect(openSeaEntrance(islands, ['i6-a', 'i6-b'])).toBe(true)
    expect(openSeaState(0, true)).toEqual({ open: true, books: 0 })
    expect(openSeaState(0, false)).toEqual({ open: false, reason: 'no-books' })
  })
  it('섬이 여섯이 아니면 닫는다', () => {
    expect(openSeaEntrance(islands.slice(0, 5), ['i5-a', 'i5-b'])).toBe(false)
  })
})
