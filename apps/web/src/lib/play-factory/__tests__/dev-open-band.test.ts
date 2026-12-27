// apps/web/src/lib/play-factory/__tests__/dev-open-band.test.ts
// 열리는 책 6차 §3 — 개발 열림 책에 구간·쓰임 구간·뜻 낱말 원형을 싣고, 섬 아이에게는 구간 안 책만 고르게 한다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { devOpenCountByGroup, devOpenForIsland, devOpenOf, groupOfIsland, type StockBook } from '../band-stock'
import { READ_ALOUD_FUNCTION_WORDS, lemmaOf, meaningKnownRatio, meaningLemmas } from '../read-aloud-words'

const usage = (bands: string[]) => ({ read: { status: 'confirmed', bands } }) as unknown as StockBook['usage']
const base: StockBook = {
  bookId: 'b', title: 'B', island: 1, status: 'approved', release: 'prod', ageBand: 'kids', licenseOk: true,
  narration: { sentences: 2, clearDone: 2, storyDone: 2 }, usage: usage(['1-2']), seaStage: null, wordCount: 20,
  meaningLemmas: ['dog', 'run'], premeetWords: ['run'],
}
const bk = (o: Partial<StockBook>): StockBook => ({ ...base, ...o })

describe('기능어 목록 — 정본 JSON 과 같다', () => {
  it('scripts/play/own-stories/read-aloud-function-words.json 과 같은 낱말', () => {
    const p = path.resolve(__dirname, '../../../../../../scripts/play/own-stories/read-aloud-function-words.json')
    const words = (JSON.parse(fs.readFileSync(p, 'utf8')) as { words: string[] }).words
    expect([...READ_ALOUD_FUNCTION_WORDS].sort()).toEqual([...words].sort())
    expect(READ_ALOUD_FUNCTION_WORDS.size).toBeLessThanOrEqual(40)
  })
})

describe('뜻 낱말 원형', () => {
  it('규칙 원형 — 복수·소유격만, -ed/-ing·-ss/-us 는 그대로', () => {
    expect(['dogs', 'puppies', 'boxes', 'houses', "mom's", 'bus', 'glass', 'running', 'jumped', 'is', 'has']
      .map(lemmaOf)).toEqual(['dog', 'puppy', 'box', 'house', 'mom', 'bus', 'glass', 'running', 'jumped', 'is', 'has'])
  })
  it('기능어·문장부호를 빼고 나온 순서, 중복 없이', () => {
    expect(meaningLemmas(['I see a dog.', 'The dogs run!', 'My dog’s ball.'])).toEqual(['dog', 'run', 'ball'])
    expect(meaningLemmas(['', '  '])).toEqual([])
  })
  it('아는 비율 — 미리 만나기 낱말은 그 책에서 아는 낱말', () => {
    expect(meaningKnownRatio(['dog', 'run', 'ball', 'cat'], new Set(['dog']), ['run'])).toBe(0.5)
    expect(meaningKnownRatio([], new Set())).toBeNull()
  })
})

describe('개발 열림 책의 구간', () => {
  const books = devOpenOf([
    bk({ bookId: 'ga', island: 1 }),
    bk({ bookId: 'na', island: 2, usage: usage(['1-2']) }), // Granddad is Sick 처럼 구간 나 책
    bk({ bookId: 'na3', island: 3, usage: usage(['3-4']) }),
    bk({ bookId: 'walk', island: 1, wordCount: 0, narration: null }),
    bk({ bookId: 'noUsage1', island: 1, usage: usage(['3-4']) }),
  ].map((b) => (b.bookId === 'noUsage1' ? { ...b, usage: { read: { status: 'confirmed', bands: ['3-4'] } } as unknown as StockBook['usage'] } : b)))

  it('groups·usageBands·뜻 낱말·미리 만나기를 싣는다', () => {
    const ga = books.find((b) => b.bookId === 'ga')!
    expect(ga.groups).toEqual(['가'])
    expect(ga.usageBands).toEqual(['1-2'])
    expect(ga.meaningLemmas).toEqual(['dog', 'run'])
    expect(ga.premeetWords).toEqual(['run'])
    expect(books.find((b) => b.bookId === 'na')!.groups).toEqual(['나'])
  })
  it('섬 1 아이에게는 구간 가 + 쓰임 1-2 책만 — 구간 나 책으로 대체하지 않는다', () => {
    expect(devOpenForIsland(books, 1).map((b) => b.bookId)).toEqual(['ga', 'walk'])
    expect(devOpenForIsland(books.filter((b) => b.groups.includes('나')), 1)).toEqual([])
    expect(devOpenForIsland(books, 3).map((b) => b.bookId)).toEqual(['na3'])
    expect(devOpenForIsland(books, 7)).toEqual([])
  })
  it('섬 → 구간', () => {
    expect([1, 2, 3, 4, 5, 6, 0].map(groupOfIsland)).toEqual(['가', '나', '나', '다', '다', '라', null])
  })
  it('구간 가 오늘 열 수 있는 것 — 읽어 줄 책·그림 산책', () => {
    expect(devOpenCountByGroup(books, '가')).toEqual({ readAloud: 2, walk: 1, solo: 0 })
  })
})
