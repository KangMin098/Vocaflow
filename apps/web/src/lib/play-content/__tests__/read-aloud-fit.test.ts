// apps/web/src/lib/play-content/__tests__/read-aloud-fit.test.ts
// 읽어 주기 적합도(보완 2026-12-22 §1): 구간 가·나 읽어 주기 고르기에만 뜻 낱말 95% · 혼자/같이 읽기·한 권 더는 모든 낱말 그대로.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { READ_ALOUD_FIT, READ_ALOUD_FUNCTION_WORDS, readAloudFit } from '../read-aloud-fit'
import { bookCoverage, pickTodayBook, type TodayBook } from '../book-reads'

const now = new Date('2026-12-22T01:00:00Z')
const page = (text: string) => ({ image: '/p.png', imageAlt: '', text, audio: '' })
const book = (id: string, level: number, texts: string[], extra: Partial<TodayBook> = {}): TodayBook =>
  ({ id, title: id, level, cover: '/c.png', pages: texts.map(page), questions: [], ...extra })

// 뜻 낱말 20개 중 19개를 안다 = 95%(경계). 기능어(i · see · a · the · my)는 몇 개든 셈에 없다.
const known19 = Array.from({ length: 19 }, (_, index) => `q${String.fromCharCode(97 + index)}x`)
const at95 = [`I see a ${known19.join(' ')} the my zzz`]
const below = [`I see a ${known19.slice(0, 18).join(' ')} zzz yyy`]

describe('readAloudFit — 뜻 낱말 비율', () => {
  it('목록은 40개 이내이고 뜻 낱말(동사·부사)이 섞이지 않았다', () => {
    expect(READ_ALOUD_FUNCTION_WORDS.size).toBeLessThanOrEqual(40)
    for (const content of ['like', 'look', 'have', 'go', 'up', 'down', 'dog', 'red', 'run']) expect(READ_ALOUD_FUNCTION_WORDS.has(content)).toBe(false)
    for (const word of ['i', 'see', 'a', 'the', 'my', 'is', 'here']) expect(READ_ALOUD_FUNCTION_WORDS.has(word)).toBe(true)
  })
  // 어드민 정본(scripts/play/own-stories/read-aloud-function-words.json · decided 2026-12-22)의 words 를 그대로 고정한다.
  // 그 파일이 이 저장소에 합쳐지면 아래 둘째 시험이 파일과도 맞춘다(없을 때 그 시험은 통과로 세지 않는다 — 고정 값 시험이 본 시험).
  const ADMIN_WORDS_20261222 = ['i', 'me', 'my', 'you', 'your', 'we', 'our', 'it', 'its', 'he', 'his', 'she', 'her', 'they', 'their', 'a', 'an', 'the', 'this', 'that', 'here', 'there', 'is', 'am', 'are', 'was', 'can', 'do', 'does', 'and', 'but', 'or', 'in', 'on', 'at', 'to', 'of', 'with', 'see']
  it('어드민이 정한 39개와 같다(고정 값)', () => {
    expect(ADMIN_WORDS_20261222).toHaveLength(39)
    expect([...READ_ALOUD_FUNCTION_WORDS].sort()).toEqual([...ADMIN_WORDS_20261222].sort())
  })
  it.skipIf(!fs.existsSync(path.resolve(__dirname, '../../../../../../scripts/play/own-stories/read-aloud-function-words.json')))('어드민 정본 파일이 합쳐지면 파일과도 같다', () => {
    const file = path.resolve(__dirname, '../../../../../../scripts/play/own-stories/read-aloud-function-words.json')
    expect([...READ_ALOUD_FUNCTION_WORDS].sort()).toEqual([...(JSON.parse(fs.readFileSync(file, 'utf8')) as { words: string[] }).words].sort())
  })
  it('경계: 19/20 = 95% 는 맞고, 18/20 = 90% 는 맞지 않는다 · 기능어는 분모에 없다', () => {
    const fit = readAloudFit(at95.map(text => ({ text })), known19)
    expect(fit).toMatchObject({ total: 20, known: 19, fits: true })
    expect(fit.ratio).toBeCloseTo(READ_ALOUD_FIT)
    expect(readAloudFit(below.map(text => ({ text })), known19)).toMatchObject({ total: 20, known: 18, fits: false })
  })
  it('어드민 readAloudRatio 와 같은 나누기: -s·-es 원형 · -ies 는 원형으로 보지 않음 · 굽은 따옴표 · 소유격은 한 토큰', () => {
    expect(readAloudFit([{ text: 'Dogs runs. Boxes!' }], ['dog', 'run', 'box'])).toMatchObject({ total: 3, known: 3, fits: true })
    expect(readAloudFit([{ text: 'Puppies' }], ['puppy'])).toMatchObject({ total: 1, known: 0 })
    expect(readAloudFit([{ text: 'Don’t' }], ["don't"])).toMatchObject({ total: 1, known: 1 })
    expect(readAloudFit([{ text: "Dog's ball" }], ['dog', 'ball'])).toMatchObject({ total: 2, known: 1 })
  })
  it('뜻 낱말이 없으면 0(맞지 않음)', () => {
    expect(readAloudFit([{ text: 'I see the. A my is here.' }], [])).toMatchObject({ total: 0, ratio: 0, fits: false })
  })
})

describe('고르기 — 구간 가·나 읽어 주기만', () => {
  it('섬 1: 그림 책 가운데 뜻 낱말 95%를 넘는 책을 먼저(쉬운 섬·id 순보다 앞)', () => {
    const unfit = book('a-unfit', 1, below, { pictureLed: true })
    const fit = book('b-fit', 2, at95, { pictureLed: true })
    const pick = pickTodayBook([unfit, fit], { learnedWords: known19, readBookIds: [], now, island: 1 })!
    expect(pick.book.id).toBe('b-fit')
    expect(pick).toMatchObject({ mode: 'aloud', independentEligible: false, levelShortage: false })
    expect(pick.aloudFit).toBeCloseTo(0.95)
    // coverage 는 모든 낱말(bookCoverage) 그대로 — 적합도가 기록·근거로 새지 않는다
    expect(pick.coverage).toBe(bookCoverage(fit, known19, now))
  })
  it('섬 1: 맞는 책이 없으면 지금처럼 쉬운 섬 → id(비율로 순서를 바꾸지 않는다)', () => {
    const lower = pickTodayBook([book('a', 1, below, { pictureLed: true }), book('b', 1, [`${known19.slice(0, 18).join(' ')} zzz`], { pictureLed: true })], { learnedWords: known19, readBookIds: [], now, island: 1 })!
    expect(lower.book.id).toBe('a')
  })
  it('섬 1: 맞는 책이 없으면 가장 쉬운 그림 책(책은 사라지지 않는다)', () => {
    const pick = pickTodayBook([book('b', 2, below, { pictureLed: true }), book('a', 1, below, { pictureLed: true })], { learnedWords: known19, readBookIds: [], now, island: 1 })!
    expect(pick.book.id).toBe('a')
    expect(pick.aloudFit).toBeCloseTo(0.9)
  })
  it('섬 3(나): 모든 낱말 95% 책이 없을 때만 뜻 낱말로 읽어 줄 책을 고르고, 그래도 없으면 부족 표시', () => {
    // 기능어가 많아 모든 낱말로는 95% 미만이지만 뜻 낱말로는 95%
    const aloudOk = book('x', 3, at95)
    const pick = pickTodayBook([aloudOk, book('y', 3, below)], { learnedWords: known19, readBookIds: [], now, island: 3 })!
    // 부족 표시는 지금처럼 「모든 낱말 95% 책 없음」 — 어드민 재고 신호는 바뀌지 않는다
    expect(pick).toMatchObject({ mode: 'aloud', levelShortage: true, independentEligible: false })
    expect(pick.book.id).toBe('x')
    expect(pick.aloudFit).toBeCloseTo(0.95)
    // 섬 3은 쉬운 섬 책으로 내려가지 않고 가장 잘 맞는 책(뜻 낱말 비율 → id)
    const easier = book('a-easy', 1, below, { pictureLed: true })
    expect(pickTodayBook([easier, aloudOk], { learnedWords: known19, readBookIds: [], now, island: 3 })!.book.id).toBe('x')
  })
  it('섬 3에서 모든 낱말 95%에 맞으면 같이 읽기 — 뜻 낱말 비율을 붙이지 않는다', () => {
    const all = book('z', 3, [`zzz ${known19.join(' ')} qtx`])
    const pick = pickTodayBook([all], { learnedWords: [...known19, 'qtx', 'zzz'], readBookIds: [], now, island: 3 })!
    expect(pick.mode).toBe('together')
    expect(pick.aloudFit).toBeUndefined()
  })
  it('섬 5(다): 혼자 읽기 기준은 모든 낱말 그대로 — 뜻 낱말 비율을 쓰지 않는다', () => {
    const pick = pickTodayBook([book('x', 5, at95)], { learnedWords: known19, readBookIds: [], now, island: 5 })!
    expect(pick.coverage).toBe(bookCoverage(book('x', 5, at95), known19, now))
    expect(pick.aloudFit).toBeUndefined()
    expect(pick.independentEligible).toBe(pick.mode === 'alone' && pick.coverage >= 0.98)
  })
  it('한 권 더는 이 비율을 쓰지 않는다(more-books 에 aloudFit 이 없다)', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../more-books.ts'), 'utf8')
    expect(source).not.toMatch(/readAloudFit|aloudFit|read-aloud-fit/)
    expect(source).toMatch(/bookCoverage\(/)
  })
})
