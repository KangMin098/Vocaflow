// apps/web/src/lib/play-content/__tests__/decode-check.test.ts
// 보완 10.4 「New words!」 — 낱말 고르기(배우지 않음 · 읽을 수 있음 · 그림 있음 · 결정적) · 8/10 경계 · 유닛 넷마다 다시 권함 ·
// 통과 뒤 solo 책 먼저 · 못 넘어도 아무것도 막지 않음 · 틀린 낱말 다시 만나기 · 보호자 「읽었어요」 한 번.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { activityWords } from '@/components/kids/contracts'
import { buildIslandOne } from '../island-one'
import { buildLetterIsland } from '../letter-island'
import { buildPhonicsIsland, PHONICS_ISLAND_ID } from '../phonics-island'
import { FREQUENT_WORDS } from '../frequent-words'
import { CURRICULUM_UNITS } from '../curriculum-plan'
import { PLAY_WORDS } from '../words'
import { pickTodayBook, type TodayBook } from '../book-reads'
import {
  appendDecodeAttempt, buildDecodePool, DECODE_CHECK_LENGTH, DECODE_ISLAND_ID, DECODE_PICTURES, DECODE_POOL, DECODE_REOFFER_UNITS, decodeAgainWords,
  decodeCheckOffer, decodePassed, decodePassedIn, EMPTY_DECODE_RECORD, guardianReadWords, isDecodable, islandUnitIds, kstDay, markGuardianRead,
  parseDecodeRecord, pickDecodeItems, readDecodeRecord, scoreDecodeCheck, taughtWords, withDecodePass, writeDecodeRecord, type DecodeItem, type DecodeRecord,
} from '../decode-check'

const PUBLIC = join(__dirname, '../../../../public')
const ISLANDS_1_3 = new Set(['sound-island', 'letter-island', 'phonics-island'])
const taught = taughtWords([buildIslandOne(), buildLetterIsland(), buildPhonicsIsland()], activityWords, [
  ...FREQUENT_WORDS.map(entry => entry.word),
  ...CURRICULUM_UNITS.filter(unit => ISLANDS_1_3.has(unit.islandId)).flatMap(unit => unit.newWords),
  ...Object.keys(PLAY_WORDS),
])
const child = '6f1c2a40-1b2c-4d3e-8f90-0a1b2c3d4e5f'
const answerAll = (items: readonly DecodeItem[], right: number) => items.map((item, i) => (i < right ? item.answer : (item.answer + 1) % 3))

describe('decode-check word pool', () => {
  it('the live pool is exactly the decodable, untaught, pictured candidates', () => {
    expect(taught.size).toBeGreaterThan(500)
    expect([...DECODE_POOL]).toEqual(buildDecodePool(DECODE_PICTURES, taught))
    expect(DECODE_POOL.length).toBeGreaterThanOrEqual(DECODE_CHECK_LENGTH + 2)
  })
  it('never overlaps a word taught in islands 1-3 (courses, quizzes, frequent words)', () => {
    for (const word of DECODE_POOL) expect(taught.has(word), word).toBe(false)
    for (const word of FREQUENT_WORDS.map(entry => entry.word)) expect(DECODE_POOL).not.toContain(word)
    // 배운 낱말 그림(snail·duck·map …)은 후보에 있지만 묶음에서 빠진다
    for (const word of ['snail', 'grass', 'boat', 'mail', 'map', 'duck', 'ball', 'bell', 'kite']) { expect(DECODE_PICTURES[word]).toBeTruthy(); expect(DECODE_POOL).not.toContain(word) }
  })
  it('every word is decodable with island 1-3 letter sounds and phonics patterns', () => {
    for (const word of DECODE_POOL) expect(isDecodable(word), word).toBe(true)
    for (const word of ['crab', 'stamp', 'chest', 'scarf', 'globe', 'gate', 'gull', 'snail', 'ball', 'fly']) expect(isDecodable(word), word).toBe(true)
    for (const word of ['conch', 'rainbow', 'eye', 'the', 'one', 'come', 'a', 'desk', 'knife', 'sh']) expect(isDecodable(word), word).toBe(false)
    expect(DECODE_POOL).not.toContain('conch')
    // ow = /aʊ/ 는 섬 3 규칙(긴 o) 밖이다.
    for (const word of ['crown', 'down', 'cow']) expect(isDecodable(word), word).toBe(false)
    for (const word of ['show', 'grow', 'slow']) expect(isDecodable(word), word).toBe(true)
    expect(DECODE_POOL).not.toContain('rainbow')
  })
  it('every word has a picture file that exists in the repo', () => {
    for (const word of DECODE_POOL) {
      const src = DECODE_PICTURES[word]
      expect(src, word).toMatch(/^\/kids\/.+\.webp$/)
      expect(existsSync(join(PUBLIC, src)), src).toBe(true)
    }
    expect(buildDecodePool({ ...DECODE_PICTURES, frog: '' }, taught)).not.toContain('frog')
  })
})

describe('decode-check items', () => {
  it('is deterministic for the same child and attempt, with no clock or randomness', () => {
    expect(pickDecodeItems(child, 1)).toEqual(pickDecodeItems(child, 1))
    expect(pickDecodeItems(child, 2)).not.toEqual(pickDecodeItems(child, 1))
    expect(pickDecodeItems('another-child-0000', 1)).not.toEqual(pickDecodeItems(child, 1))
  })
  it('shows 10 distinct pool words, each with 3 distinct pictures from the same pool and one answer', () => {
    for (let attempt = 1; attempt <= 30; attempt++) {
      const items = pickDecodeItems(child, attempt)
      expect(items).toHaveLength(DECODE_CHECK_LENGTH)
      expect(new Set(items.map(item => item.word)).size).toBe(DECODE_CHECK_LENGTH)
      for (const item of items) {
        expect(item.choices).toHaveLength(3)
        expect(new Set(item.choices).size).toBe(3)
        expect(item.choices[item.answer]).toBe(item.word)
        for (const choice of item.choices) { expect(DECODE_POOL).toContain(choice); expect(taught.has(choice)).toBe(false) }
      }
    }
  })
  it('moves the answer position around', () => {
    const positions = new Set(Array.from({ length: 10 }, (_, a) => pickDecodeItems(child, a + 1)).flat().map(item => item.answer))
    expect(positions).toEqual(new Set([0, 1, 2]))
  })
})

describe('decode-check pass boundary', () => {
  const items = pickDecodeItems(child, 1)
  it('8 of 10 passes, 7 of 10 does not', () => {
    expect(scoreDecodeCheck(items, answerAll(items, 8))).toMatchObject({ correct: 8, total: 10, passed: true })
    const seven = scoreDecodeCheck(items, answerAll(items, 7))
    expect(seven).toMatchObject({ correct: 7, passed: false })
    expect(seven.wrong).toEqual(items.slice(7).map(item => item.word))
    expect(scoreDecodeCheck(items, answerAll(items, 10)).passed).toBe(true)
  })
  it('an unanswered word counts as wrong and a short check never passes', () => {
    expect(scoreDecodeCheck(items, [...answerAll(items, 9).slice(0, 9), null])).toMatchObject({ correct: 9, passed: true })
    expect(scoreDecodeCheck(items, answerAll(items, 8).map((value, i) => (i === 0 ? undefined : value)))).toMatchObject({ correct: 7, passed: false })
    const short = items.slice(0, 9)
    expect(scoreDecodeCheck(short, short.map(item => item.answer))).toMatchObject({ correct: 9, passed: false })
  })
})

describe('decode-check offer and record', () => {
  const island3 = ['i3-a', 'i3-b', 'i3-c']
  const attemptWith = (record: DecodeRecord, right: number, unitsDone: number, attemptNo = record.attempts.length + 1) => {
    const items = pickDecodeItems(child, attemptNo, DECODE_POOL, decodeAgainWords(record))
    return appendDecodeAttempt(record, items, scoreDecodeCheck(items, answerAll(items, right)), { day: '2026-12-25', unitsDone })
  }
  it('is offered only after the last island-3 unit, once at first', () => {
    expect(decodeCheckOffer({ island3UnitIds: island3, completedUnitIds: ['i3-a', 'i3-b'], record: EMPTY_DECODE_RECORD })).toMatchObject({ due: false, reason: 'island-open' })
    expect(decodeCheckOffer({ island3UnitIds: [], completedUnitIds: ['x'], record: EMPTY_DECODE_RECORD }).due).toBe(false)
    expect(decodeCheckOffer({ island3UnitIds: island3, completedUnitIds: island3, record: EMPTY_DECODE_RECORD })).toEqual({ due: true, attempt: 1, reason: 'first' })
  })
  it('after a fail it is offered again every 4 more units', () => {
    const done = [...island3]
    const failed = attemptWith(EMPTY_DECODE_RECORD, 6, done.length)
    expect(decodePassed(failed)).toBe(false)
    const after = (n: number) => decodeCheckOffer({ island3UnitIds: island3, completedUnitIds: [...done, ...Array.from({ length: n }, (_, i) => `i4-${i}`)], record: failed })
    for (let n = 0; n < DECODE_REOFFER_UNITS; n++) expect(after(n)).toMatchObject({ due: false, reason: 'wait' })
    expect(after(DECODE_REOFFER_UNITS)).toEqual({ due: true, attempt: 2, reason: 'again' })
    const failedTwice = attemptWith(failed, 7, done.length + DECODE_REOFFER_UNITS)
    expect(decodeCheckOffer({ island3UnitIds: island3, completedUnitIds: [...done, ...Array.from({ length: 7 }, (_, i) => `i4-${i}`)], record: failedTwice }).due).toBe(false)
    expect(decodeCheckOffer({ island3UnitIds: island3, completedUnitIds: [...done, ...Array.from({ length: 8 }, (_, i) => `i4-${i}`)], record: failedTwice }).due).toBe(true)
  })
  it('is not offered again after a pass', () => {
    const passed = attemptWith(EMPTY_DECODE_RECORD, 9, 3)
    expect(decodePassed(passed)).toBe(true)
    expect(decodeCheckOffer({ island3UnitIds: island3, completedUnitIds: [...island3, ...Array.from({ length: 12 }, (_, i) => `u${i}`)], record: passed })).toMatchObject({ due: false, reason: 'passed' })
  })
  it('wrong words come back first in the next check (meet again) until a pass', () => {
    const failed = attemptWith(EMPTY_DECODE_RECORD, 7, 3)
    const wrong = failed.attempts[0].wrong
    expect(wrong).toHaveLength(3)
    expect(decodeAgainWords(failed)).toEqual(wrong)
    expect(pickDecodeItems(child, 2, DECODE_POOL, decodeAgainWords(failed)).slice(0, 3).map(item => item.word)).toEqual(wrong)
    expect(decodeAgainWords(attemptWith(failed, 10, 7))).toEqual([])
  })
  it('stores date, correct/10, pass and wrong words on the device and reads them back', () => {
    const memory = new Map<string, string>()
    const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value) } }
    const record = attemptWith(EMPTY_DECODE_RECORD, 8, 3)
    expect(writeDecodeRecord(storage, child, record)).toBe(true)
    const back = readDecodeRecord(storage, child)
    expect(back).toEqual(record)
    expect(back.attempts[0]).toMatchObject({ attempt: 1, day: '2026-12-25', correct: 8, total: 10, passed: true, unitsDone: 3 })
    expect(readDecodeRecord(storage, 'nobody')).toEqual(EMPTY_DECODE_RECORD)
    expect(parseDecodeRecord('{"attempts":[{"attempt":1,"day":"x","correct":11,"total":10,"passed":true}]}')).toEqual(EMPTY_DECODE_RECORD)
    expect(parseDecodeRecord('not json')).toEqual(EMPTY_DECODE_RECORD)
    expect(readDecodeRecord({ getItem: () => { throw new Error('denied') }, setItem: () => {} }, child)).toEqual(EMPTY_DECODE_RECORD)
  })
  it('guardian "read it" marks up to 5 shown words, only once', () => {
    const record = attemptWith(EMPTY_DECODE_RECORD, 6, 3)
    const five = guardianReadWords(record)
    expect(five).toEqual(record.attempts[0].words.slice(0, 5))
    const marked = markGuardianRead(record, [five[0], five[2], 'not-shown'], '2026-12-26')
    expect(marked.guardianRead).toEqual({ day: '2026-12-26', attempt: 1, words: [five[0], five[2]] })
    expect(markGuardianRead(marked, five, '2026-12-27')).toBe(marked)
    expect(markGuardianRead(record, [], '2026-12-26')).toBe(record)
    expect(markGuardianRead(EMPTY_DECODE_RECORD, five, '2026-12-26')).toBe(EMPTY_DECODE_RECORD)
    // 보호자 표시는 통과·다시 권하기에 아무 영향이 없다
    expect(decodePassed(marked)).toBe(false)
  })
  it('kstDay uses the injected time', () => {
    expect(kstDay(new Date('2026-12-24T15:30:00Z'))).toBe('2026-12-25')
    expect(kstDay(new Date('2026-12-24T14:59:00Z'))).toBe('2026-12-24')
  })
  it('finds island-3 unit ids from the bundle islands', () => {
    expect(DECODE_ISLAND_ID).toBe(PHONICS_ISLAND_ID)
    const manifest = buildPhonicsIsland()
    expect(islandUnitIds(manifest.islands)).toEqual(manifest.islands[0].levels.flatMap(level => level.unitIds))
    expect(islandUnitIds(manifest.islands).length).toBe(manifest.units.length)
    expect(islandUnitIds([{ id: 'letter-island', levels: [{ unitIds: ['a'] }] }])).toEqual([])
  })
})

describe('decode-check pass cookie', () => {
  it('adds and reads child ids, ignores junk, keeps the last 8', () => {
    const one = withDecodePass(undefined, child)
    expect(decodePassedIn(one, child)).toBe(true)
    expect(decodePassedIn(encodeURIComponent(one), child.toUpperCase())).toBe(true)
    expect(decodePassedIn(one, '00000000-0000-4000-8000-000000000001')).toBe(false)
    expect(decodePassedIn('<script>,', child)).toBe(false)
    expect(withDecodePass(one, 'bad id!')).toBe(one)
    let many = ''
    for (let i = 0; i < 10; i++) many = withDecodePass(many, `00000000-0000-4000-8000-00000000000${i}`)
    expect(many.split(',')).toHaveLength(8)
    expect(decodePassedIn(many, '00000000-0000-4000-8000-000000000000')).toBe(false)
    expect(decodePassedIn(many, '00000000-0000-4000-8000-000000000009')).toBe(true)
  })
})

describe('today book after the decode check (island 3)', () => {
  const now = new Date('2026-12-25T01:00:00Z')
  const q = { promptAudio: '/a.wav', choices: [{ image: '/x.webp', imageAlt: 'x' }, { image: '/y.webp', imageAlt: 'y' }], answer: '/x.webp' }
  const book = (id: string, texts: string[]): TodayBook => ({ id, title: id, level: 3, cover: '/c.webp', pages: texts.map(text => ({ image: '/p.webp', imageAlt: 'p', text, audio: '/p.wav' })), questions: [q, q, q] })
  const learned = ['pip', 'see', 'sees', 'a', 'the', 'cat', 'is', 'red', 'big', 'dog', 'run', 'can', 'and']
  const easy = book('b-easy', ['Pip sees a cat.', 'The cat is red.', 'The dog can run.'])
  const harder = book('a-harder', ['Pip sees a cat.', 'The cat is red and big.', 'The dog can run.', 'The yak naps.'])
  const input = { learnedWords: learned, readBookIds: [], now, island: 3 }

  it('after a pass, recommends a "Read by myself" (solo) book first', () => {
    const pick = pickTodayBook([harder, easy], { ...input, decodePassed: true })
    expect(pick).toMatchObject({ reading: 'solo', mode: 'alone', independentEligible: false, levelShortage: false })
    expect(pick?.book.id).toBe('b-easy')
  })
  it('before a pass or after a fail, the pick stays exactly as before — nothing is blocked', () => {
    const plain = pickTodayBook([harder, easy], input)
    expect(plain).not.toBeNull()
    expect(plain?.reading).toBeUndefined()
    expect(pickTodayBook([harder, easy], { ...input, decodePassed: false })).toEqual(plain)
  })
  it('a pass with no solo book falls back to the normal pick', () => {
    const only = [harder]
    expect(pickTodayBook(only, { ...input, decodePassed: true })).toEqual(pickTodayBook(only, input))
  })
  it('a pass does not change islands other than 3', () => {
    const level2 = { ...easy, level: 2, pictureLed: true }
    expect(pickTodayBook([level2], { ...input, island: 2, decodePassed: true })).toEqual(pickTodayBook([level2], { ...input, island: 2 }))
  })
})
