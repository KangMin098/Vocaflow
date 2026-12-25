// apps/web/src/lib/play-content/__tests__/read-aloud-fit.test.ts
// 읽어 주기 적합도(보완 2026-12-22 §1): 구간 가·나 읽어 주기 고르기에만 뜻 낱말 95% · 혼자/같이 읽기·한 권 더는 모든 낱말 그대로.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { READ_ALOUD_FIT, READ_ALOUD_FUNCTION_WORDS, readAloudChoice, readAloudFit } from '../read-aloud-fit'
import { bookListenRead } from '../listen-read'
import { bookCoverage, pickTodayBook, type TodayBook } from '../book-reads'

const now = new Date('2026-12-22T01:00:00Z')
const page = (text: string) => ({ image: '/p.png', imageAlt: '', text, audio: '' })
const book = (id: string, level: number, texts: string[], extra: Partial<TodayBook> = {}): TodayBook =>
  ({ id, title: id, level, cover: '/c.png', pages: texts.map(page), questions: [], ...extra })

// 뜻 낱말 20개 중 19개를 안다 = 95%(경계). 기능어(i · see · a · the · my)는 몇 개든 셈에 없다.
const known19 = Array.from({ length: 19 }, (_, index) => `q${String.fromCharCode(97 + index)}x`)
const at95 = [`I see a ${known19.join(' ')} the my zzz`]
const below = [`I see a ${known19.slice(0, 18).join(' ')} zzz yyy`]
// 숫자 없는 낱말(토큰은 [a-z]+): 0 → wbax …
const letterWord = (i: number) => `w${String.fromCharCode(98 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}x`
// 15/20 = 75% — 읽어 줄 책 바닥(80%) 아래
const below80 = [`I see a ${known19.slice(0, 15).join(' ')} zzz yyy www vvv uuu`]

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
  it('어드민 readAloudRatio 와 같은 나누기: -s·-es 원형 · -ies 는 원형으로 보지 않음 · 굽은 따옴표 · 줄임꼴 풀기 · 소유격 떼기', () => {
    expect(readAloudFit([{ text: 'Dogs runs. Boxes!' }], ['dog', 'run', 'box'])).toMatchObject({ total: 3, known: 3, fits: true })
    expect(readAloudFit([{ text: 'Puppies' }], ['puppy'])).toMatchObject({ total: 1, known: 0 })
    // 줄임꼴은 풀어서 본다: Don’t → do(기능어) + not(뜻 낱말)
    expect(readAloudFit([{ text: 'Don’t' }], ['not'])).toMatchObject({ total: 1, known: 1 })
    expect(readAloudFit([{ text: 'Don’t' }], ["don't"])).toMatchObject({ total: 1, known: 0 })
    expect(readAloudFit([{ text: 'We won‘t jump. Itʼs fun.' }], ['will', 'jump', 'fun'])).toEqual(readAloudFit([{ text: "We won't jump. It's fun." }], ['will', 'jump', 'fun']))
    expect(readAloudFit([{ text: 'We won‘t jump.' }], ['will', 'jump'])).toMatchObject({ total: 3, known: 2 })
    expect(readAloudFit([{ text: "Dog's ball" }], ['dog', 'ball'])).toMatchObject({ total: 2, known: 2 })
  })
  it('뜻 낱말이 없으면 0(맞지 않음)', () => {
    expect(readAloudFit([{ text: 'I see the. A my is here.' }], [])).toMatchObject({ total: 0, ratio: 0, fits: false })
  })
})

describe('고르기 — 구간 가·나 읽어 주기만', () => {
  it('섬 1: 같은 구간(섬 1) 그림 책 가운데 뜻 낱말 95% 책 — 섬 2(구간 나) 책은 맞아도 고르지 않는다', () => {
    const unfit = book('a-unfit', 1, below80, { pictureLed: true })
    const fit = book('b-fit', 1, at95, { pictureLed: true })
    const otherStage = book('a-stage-na', 2, at95, { pictureLed: true })
    const pick = pickTodayBook([unfit, otherStage, fit], { learnedWords: known19, readBookIds: [], now, island: 1 })!
    expect(pick.book.id).toBe('b-fit')
    expect(pick).toMatchObject({ mode: 'aloud', independentEligible: false, levelShortage: false })
    expect(pick.aloudFit).toBeCloseTo(0.95)
    // coverage 는 모든 낱말(bookCoverage) 그대로 — 적합도가 기록·근거로 새지 않는다
    expect(pick.coverage).toBe(bookCoverage(fit, known19, now))
    expect(pickTodayBook([otherStage], { learnedWords: known19, readBookIds: [], now, island: 1 })).toBeNull()
  })
  it('섬 1: 맞는 책이 없으면 null(그 자리는 그림 산책, 그것도 없으면 비운다) — 책은 사라질 수 있다', () => {
    expect(pickTodayBook([book('a', 1, below80, { pictureLed: true }), book('b', 1, below, { pictureLed: true })], { learnedWords: known19, readBookIds: [], now, island: 1 })).toBeNull()
  })
  it('경계: 80% 바로 아래(15/20 = 75%)·79%는 미리 만나기로 채울 수 있어도 내지 않는다', () => {
    const pre = ['zz1', 'zz2', 'zz3', 'zz4', 'zz5']
    const b75 = book('b75', 1, [`${known19.slice(0, 15).join(' ')} ${pre.join(' ')}`], { pictureLed: true, premeet: pre })
    expect(readAloudChoice(b75.pages, known19, pre)).toMatchObject({ eligible: false, premeetNeeded: null })
    expect(pickTodayBook([b75], { learnedWords: known19, readBookIds: [], now, island: 1 })).toBeNull()
    // 79/100 — 80% 바로 아래
    const k79 = Array.from({ length: 79 }, (_, i) => letterWord(i))
    const p79 = [`${k79.join(' ')} ${Array.from({ length: 21 }, () => 'mmx').join(' ')}`]
    expect(readAloudChoice(p79.map(text => ({ text })), k79, ['mmx'])).toMatchObject({ eligible: false })
  })
  it('경계: 80% 바로 위(16/20)는 미리 만나기 셋 이하로 95%에 닿을 때만', () => {
    // 16/20 — 모르는 4개 중 3개를 미리 만나기로 덮으면 19/20 = 95%
    const pages80 = [`${known19.slice(0, 16).join(' ')} mma mmb mmc mmd`]
    const ok = book('ok80', 1, pages80, { pictureLed: true, premeet: ['mma', 'mmb', 'mmc'] })
    expect(readAloudChoice(ok.pages, known19, ok.premeet)).toMatchObject({ eligible: true, premeetNeeded: 3 })
    expect(pickTodayBook([ok], { learnedWords: known19, readBookIds: [], now, island: 1 })!.book.id).toBe('ok80')
    // 미리 만나기가 둘뿐이면 18/20 = 90% — 내지 않는다
    const short = book('short80', 1, pages80, { pictureLed: true, premeet: ['mma', 'mmb'] })
    expect(pickTodayBook([short], { learnedWords: known19, readBookIds: [], now, island: 1 })).toBeNull()
    // 82/98 ≈ 84% — 미리 만나기 낱말 하나가 토큰 셋을 덮어 95%(94/98)에 닿으려면 넷이 든다 → 거절
    const k82 = Array.from({ length: 82 }, (_, i) => letterWord(i))
    const four = [`${k82.join(' ')} ${['ma', 'mb', 'mc', 'md', 'me'].map(w => `${w}x ${w}x ${w}x`).join(' ')} xx`]
    const choice = readAloudChoice(four.map(text => ({ text })), k82, ['max', 'mbx', 'mcx', 'mdx', 'mex'])
    expect(choice.base.ratio).toBeGreaterThanOrEqual(0.8)
    expect(choice).toMatchObject({ eligible: false, premeetNeeded: 4 })
  })
  it('배운 낱말로 95%인 책이 미리 만나기가 드는 책보다 먼저', () => {
    const pages80 = [`${known19.slice(0, 16).join(' ')} mma mmb mmc mmd`]
    const withPre = book('a-pre', 1, pages80, { pictureLed: true, premeet: ['mma', 'mmb', 'mmc'] })
    const plain = book('z-plain', 1, at95, { pictureLed: true })
    expect(pickTodayBook([withPre, plain], { learnedWords: known19, readBookIds: [], now, island: 1 })!.book.id).toBe('z-plain')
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
  it('섬 5(다): 계약 판 14 — 판정은 listenReadChoice(뜻 낱말 원형 비율) · 읽어 주기 비율(aloudFit)은 쓰지 않는다', () => {
    const choice = bookListenRead(book('x', 5, at95), known19, 5)
    const pick = pickTodayBook([book('x', 5, at95)], { learnedWords: known19, readBookIds: [], now, island: 5 })
    if (!choice.mode) { expect(pick).toBeNull(); return }
    expect(pick!.coverage).toBe(choice.ratio)
    expect(pick!.reading).toBe(choice.mode)
    expect(pick!.aloudFit).toBeUndefined()
    expect(pick!.independentEligible).toBe(choice.mode === 'solo')
  })
  it('한 권 더: 혼자 읽기 기준은 모든 낱말 98% 그대로 — 읽어 주기 바닥(readAloudChoice)은 섬 1~2 읽어 주기에만(5차 §1)', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../more-books.ts'), 'utf8')
    expect(source).not.toMatch(/readAloudFit|aloudFit/)
    expect(source).toMatch(/!picture && coverage < COVERAGE\.independent/)
    expect(source).toMatch(/picture && !\(book\.pictureLed && book\.level <= 2 && readAloudChoice\(/)
  })
})

describe('R3 — 섬 1~3 에서도 책 이름은 아는 낱말 · 책 앞에서 이름을 만난다(계약 판 14 §33)', () => {
  // 뜻 낱말 20개 = 배운 낱말 17 + 이름 3(Pip · Pip’s · Mo). 이름을 모르는 낱말로 세면 85% — 미리 만나기가 없어 읽어 주지 못한다.
  const namedText = [`I see Pip. ${known19.slice(0, 17).join(' ')} Pip’s Mo`]
  it('readAloudChoice: 이름은 바닥(base)에도 아는 낱말 · 분모는 그대로 · 이름 인자가 없으면 지금과 같다', () => {
    const pages = namedText.map(text => ({ text }))
    expect(readAloudChoice(pages, known19)).toMatchObject({ eligible: false, premeetNeeded: null })
    expect(readAloudChoice(pages, known19).base).toMatchObject({ total: 20, known: 17 })
    const named = readAloudChoice(pages, known19, [], [' Pip ', 'Mo'])
    expect(named).toMatchObject({ eligible: true, premeetNeeded: 0, ratio: 1 })
    expect(named.base).toMatchObject({ total: 20, known: 20 })
  })
  it('이름으로 바닥 80%를 넘어도 남은 몫은 미리 만나기 셋 이하로만 채운다', () => {
    // 뜻 낱말 20 = 배운 15 + 이름 1 + 모르는 4 → 이름까지 80%, 미리 만나기 3개로 19/20 = 95%
    const pages = [{ text: `${known19.slice(0, 15).join(' ')} Pip mma mmb mmc mmd` }]
    expect(readAloudChoice(pages, known19, ['mma', 'mmb', 'mmc'])).toMatchObject({ eligible: false, premeetNeeded: null })
    expect(readAloudChoice(pages, known19, ['mma', 'mmb', 'mmc'], ['Pip'])).toMatchObject({ eligible: true, premeetNeeded: 3 })
    expect(readAloudChoice(pages, known19, ['mma', 'mmb'], ['Pip'])).toMatchObject({ eligible: false })
  })
  it.each([1, 2])('섬 %i 읽어 주기: 이름 덕에 골라지고 meetNames(원래 글꼴 · 한 번씩)가 실린다 · coverage 도 이름을 센다', island => {
    const named = book(`named-${island}`, island, namedText, { pictureLed: true, names: ['Pip', 'Mo', 'pip'] })
    expect(pickTodayBook([{ ...named, names: undefined }], { learnedWords: known19, readBookIds: [], now, island })).toBeNull()
    const pick = pickTodayBook([named], { learnedWords: known19, readBookIds: [], now, island })!
    expect(pick).toMatchObject({ mode: 'aloud', aloudFit: 1, meetNames: ['Pip', 'Mo'] })
    expect(pick.coverage).toBe(bookCoverage(named, known19, now, named.names))
  })
  it('섬 3: 모든 낱말 95% 책(같이 읽기)에도 · 읽어 주기로 내려간 책에도 meetNames 가 실린다', () => {
    const fits = book('fits3', 3, namedText, { names: ['Pip', 'Mo'] })
    expect(pickTodayBook([fits], { learnedWords: known19, readBookIds: [], now, island: 3 })).toMatchObject({ mode: 'together', levelShortage: false, meetNames: ['Pip', 'Mo'] })
    // see·here 는 읽어 주기 기능어지만 모든 낱말 셈에서는 모르는 낱말 — 모든 낱말 95% 미달 → 읽어 주기(부족 표시)
    const aloud = book('aloud3', 3, [`${namedText[0]} see see see here here here`], { names: ['Pip', 'Mo'] })
    const pick = pickTodayBook([aloud], { learnedWords: known19, readBookIds: [], now, island: 3 })!
    expect(pick).toMatchObject({ mode: 'aloud', levelShortage: true, aloudFit: 1, meetNames: ['Pip', 'Mo'] })
    expect(pickTodayBook([{ ...aloud, names: undefined }], { learnedWords: known19, readBookIds: [], now, island: 3 })).toBeNull()
  })
  it('이름이 없는 책은 meetNames 를 싣지 않는다(책 앞 만나기는 지금처럼 낱말이 있을 때만)', () => {
    const plain = book('plain', 1, at95, { pictureLed: true })
    expect(pickTodayBook([plain], { learnedWords: known19, readBookIds: [], now, island: 1 })).not.toHaveProperty('meetNames')
  })
})
