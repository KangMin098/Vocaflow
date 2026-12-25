// apps/web/src/lib/play-content/__tests__/guide-shelf-fit.test.ts
import { describe, expect, it } from 'vitest'
import { fitGuideShelf } from '../guide-shelf-fit'

// 기능어 the·is 는 빼고 센다.
const text = 'The cat is here. The dog is here. The sun is here. The hat is here. '.repeat(5).replace(/here/g, 'big')
const book = (id: string, level: number, meet: string[] = []) => ({ id, level, pages: [{ text }], meet: meet.map(word => ({ word })) })
// cat·dog·sun·hat·big = 뜻 낱말 다섯 종류, 토큰 40개(낱말마다 5번·big 20번)
const all = ['cat', 'dog', 'sun', 'hat', 'big']

describe('이끎 책장 거르기(6차)', () => {
  it('섬 4 이상이면 그대로 둔다', () => {
    const books = [book('a', 1), book('b', 5)]
    expect(fitGuideShelf(books, { island: 4, learnedWords: [], readBookIds: [] }).map(b => b.id)).toEqual(['a', 'b'])
  })

  it('섬을 모르면 섬 1·구간 가로 본다(7차) — 같은 구간 · 읽어 주기 바닥', () => {
    const books = [book('fit', 1), book('stage2', 2), book('stage5', 5)]
    expect(fitGuideShelf(books, { learnedWords: all, readBookIds: [] }).map(b => b.id)).toEqual(['fit'])
    expect(fitGuideShelf(books, { island: Number.NaN, learnedWords: [], readBookIds: [] })).toEqual([])
  })

  it('섬 1: 같은 구간(단계 1)이고 배운 낱말 95% 이상인 책만', () => {
    const books = [book('fit', 1), book('stage2', 2), book('stage4', 4)]
    expect(fitGuideShelf(books, { island: 1, learnedWords: all, readBookIds: [] }).map(b => b.id)).toEqual(['fit'])
  })

  it('80% 미만은 미리 만나기 낱말이 있어도 내지 않는다', () => {
    // big(20)·cat(5) 만 앎 = 25/40 = 62.5%
    const books = [book('low', 1, ['dog', 'sun', 'hat'])]
    expect(fitGuideShelf(books, { island: 1, learnedWords: ['big', 'cat'], readBookIds: [] })).toEqual([])
  })

  it('80~95%는 미리 만나기 셋 이하로 95%를 채울 때만', () => {
    // hat 만 모름 = 35/40 = 87.5% → 미리 만나기 hat 하나로 100%
    expect(fitGuideShelf([book('fill', 1, ['hat'])], { island: 1, learnedWords: ['big', 'cat', 'dog', 'sun'], readBookIds: [] }).map(b => b.id)).toEqual(['fill'])
    expect(fitGuideShelf([book('nofill', 1)], { island: 1, learnedWords: ['big', 'cat', 'dog', 'sun'], readBookIds: [] })).toEqual([])
  })

  it('책 이름(premeet.names)은 아는 낱말로 센다(R3) — 이름이 없으면 지금과 같다', () => {
    // hat 을 이름 Hat 으로 본다: 배운 낱말 big·cat·dog·sun 에 이름까지 = 40/40
    expect(fitGuideShelf([{ ...book('named', 1), names: ['Hat'] }], { island: 1, learnedWords: ['big', 'cat', 'dog', 'sun'], readBookIds: [] }).map(b => b.id)).toEqual(['named'])
    expect(fitGuideShelf([book('named', 1)], { island: 1, learnedWords: ['big', 'cat', 'dog', 'sun'], readBookIds: [] })).toEqual([])
  })

  it('섬 2: 구간 나에서 읽어 주기 책(단계 2)만 — 단계 3·1 은 빠진다', () => {
    const books = [book('s1', 1), book('s2', 2), book('s3', 3)]
    expect(fitGuideShelf(books, { island: 2, learnedWords: all, readBookIds: [] }).map(b => b.id)).toEqual(['s2'])
  })

  it('섬 3: 같은 구간(단계 2~3)만, 바닥은 걸지 않는다', () => {
    const books = [book('s2', 2), book('s3', 3), book('s4', 4), book('s1', 1)]
    expect(fitGuideShelf(books, { island: 3, learnedWords: [], readBookIds: [] }).map(b => b.id)).toEqual(['s2', 's3'])
  })

  it('끝까지 읽은 책은 맞지 않아도 남긴다(내 책장 다시 읽기)', () => {
    const books = [book('read', 4), book('new', 4)]
    expect(fitGuideShelf(books, { island: 1, learnedWords: [], readBookIds: ['read'] }).map(b => b.id)).toEqual(['read'])
  })
})
