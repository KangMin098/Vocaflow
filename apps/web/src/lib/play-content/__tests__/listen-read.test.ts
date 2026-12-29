// apps/web/src/lib/play-content/__tests__/listen-read.test.ts
// 20차 — 계약 판 14 §33~36 들으며 읽기: 이름은 아는 낱말 · 섬 4부터 95%(또렷한 벌) · 98% 혼자 읽기 · 누를 낱말 · 섬 4+ 고르기.
import { describe, expect, it } from 'vitest'
import { bookListenRead, knownLemmas, pressTokens } from '../listen-read'
import { bookCoverage, pickTodayBook, withoutAnswers, type TodayBook } from '../book-reads'
import { pickMoreBooks } from '../more-books'

const now = new Date('2026-12-25T03:00:00Z')

/** 뜻 낱말 n 개(w0…) 중 known 개를 아는 책 — 뜻 낱말만 쓰고 기능어는 넣지 않는다. */
function book(id: string, text: string, extra: Partial<TodayBook> = {}): TodayBook {
  return { id, title: id, level: 4, cover: '/c.webp', pages: [{ image: '/p.webp', imageAlt: 'p', text, audio: '/a.mp3' }], questions: [], ...extra }
}
const words = (n: number, prefix = 'w') => Array.from({ length: n }, (_, i) => `${prefix}${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}x`)

describe('bookListenRead — 판정', () => {
  const all = words(100)
  const text = all.join(' ')
  it('98% 이상은 solo · 95~98% + 또렷한 벌은 listen_read · 또렷한 벌 없으면 열지 않음', () => {
    expect(bookListenRead(book('a', text), all.slice(0, 98), 4).mode).toBe('solo')
    expect(bookListenRead(book('a', text, { clearComplete: true }), all.slice(0, 97), 4).mode).toBe('listen_read')
    expect(bookListenRead(book('a', text), all.slice(0, 97), 4).mode).toBeNull()
    expect(bookListenRead(book('a', text, { clearComplete: true }), all.slice(0, 95), 4).mode).toBe('listen_read')
    expect(bookListenRead(book('a', text, { clearComplete: true }), all.slice(0, 94), 4).mode).toBeNull()
  })
  it('섬 3 이하는 늘 열지 않는다(구간 가·나 고르기는 그대로)', () => {
    expect(bookListenRead(book('a', text), all, 3).mode).toBeNull()
  })
  it('이름은 아는 낱말로 센다 — 분모는 그대로 · Pip 과 Pip’s 둘 다', () => {
    const named = book('n', `${all.slice(0, 18).join(' ')} Pip Pip’s`, { names: ['Pip'] })
    const choice = bookListenRead(named, all.slice(0, 18), 4)
    expect(choice.ratio).toBe(1)
    expect(choice.pressWords).toEqual([])
    const unnamed = bookListenRead(book('n', `${all.slice(0, 18).join(' ')} Pip`), all.slice(0, 18), 4)
    expect(unnamed.ratio).toBeCloseTo(18 / 19)
    expect(unnamed.pressWords).toEqual(['pip'])
  })
  it('배운 낱말의 복수꼴은 원형으로 맞는다', () => {
    expect(knownLemmas(['Cats']).has('cat')).toBe(true)
    expect(bookListenRead(book('c', 'cats dog'), ['cat', 'dogs'], 4).ratio).toBe(1)
  })
})

describe('pressTokens — 누를 낱말', () => {
  it('같은 낱말이 여러 번이면 모두 · 문장부호는 겉 글에 남는다 · 기능어·이름은 단추가 아니다', () => {
    const tokens = pressTokens('The fox ran. A fox, Pip!', ['fox'])
    expect(tokens.map(t => t.text)).toEqual(['The', 'fox', 'ran.', 'A', 'fox,', 'Pip!'])
    expect(tokens.map(t => t.press)).toEqual([null, 'fox', null, null, 'fox', null])
  })
  it('줄임꼴은 겉 낱말 하나 · 굽은 따옴표도 같다', () => {
    expect(pressTokens('I don’t know', ['not']).map(t => t.press)).toEqual([null, 'not', null])
    expect(pressTokens("Foxes' den", ['fox']).map(t => t.press)[0]).toBe('fox')
  })
  it('누를 낱말이 없으면 모두 null', () => {
    expect(pressTokens('a b c', []).every(t => t.press === null)).toBe(true)
  })
})

describe('pickTodayBook 섬 4+ (계약 판 14)', () => {
  const all = words(100)
  const solo = book('s', all.join(' '))
  const listen = book('l', all.join(' '), { clearComplete: true })
  it('98% 책과 95% 책이 함께면 solo 먼저 — 섬 4 는 근거 아님 · 섬 5 는 근거', () => {
    const learned = all.slice(0, 98)
    const lower = book('l2', [...all.slice(0, 96), ...words(4, 'z')].join(' '), { clearComplete: true })
    const pick4 = pickTodayBook([lower, solo], { learnedWords: learned, readBookIds: [], now, island: 4 })
    expect(pick4).toMatchObject({ reading: 'solo', mode: 'alone', independentEligible: false })
    expect(pick4!.book.id).toBe('s')
    const pick5 = pickTodayBook([{ ...solo, level: 5 }], { learnedWords: learned, readBookIds: [], now, island: 5 })
    expect(pick5).toMatchObject({ reading: 'solo', independentEligible: true })
  })
  it('listen_read 는 together · 판정 비율 · 누를 낱말 · 정답 지우기 뒤에도 남는다', () => {
    const pick = pickTodayBook([listen], { learnedWords: all.slice(0, 96), readBookIds: [], now, island: 4 })
    expect(pick).toMatchObject({ reading: 'listen_read', mode: 'together', coverage: 0.96, levelShortage: false })
    expect(pick!.pressWords).toHaveLength(4)
    expect(withoutAnswers(pick!).pressWords).toEqual(pick!.pressWords)
  })
  it('맞는 책이 없으면 null(자리 비움) · 다른 구간 책은 고르지 않는다', () => {
    expect(pickTodayBook([listen], { learnedWords: all.slice(0, 90), readBookIds: [], now, island: 4 })).toBeNull()
    expect(pickTodayBook([{ ...solo, level: 6 }], { learnedWords: all, readBookIds: [], now, island: 4 })).toBeNull()
  })
  it('이름은 책 앞에서 만날 이름으로 실린다(원래 글꼴 · 한 번씩)', () => {
    const named = book('m', `${all.slice(0, 50).join(' ')} Pip Mo`, { names: ['Pip', 'Mo', ' Pip '] })
    expect(pickTodayBook([named], { learnedWords: all.slice(0, 50), readBookIds: [], now, island: 4 })!.meetNames).toEqual(['Pip', 'Mo'])
  })
})

describe('섬 1~3 · 한 권 더', () => {
  it('bookCoverage 는 이름을 아는 낱말로 더한다(인자 없으면 지금과 같다)', () => {
    const b = book('x', 'Pip runs')
    expect(bookCoverage(b, ['run'], now)).toBeLessThan(bookCoverage(b, ['run'], now, ['Pip']))
  })
  it('섬 4+ 한 권 더는 solo 책만', () => {
    const all = words(100)
    const solo = book('s', all.join(' '))
    const listen = book('l', [...all.slice(0, 96), ...words(4, 'z')].join(' '), { clearComplete: true })
    const picks = pickMoreBooks([solo, listen], { learnedWords: all, readBookIds: [], now, island: 4, after: null })
    expect(picks.map(p => p.book.id)).toEqual(['s'])
    expect(picks[0]).toMatchObject({ reading: 'solo', mode: 'alone', independentEligible: false })
  })
})
