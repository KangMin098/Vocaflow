// apps/web/src/lib/play-content/__tests__/interests.test.ts
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { interestScore, orderByInterest, readInterests, writeInterests } from '../interests'

beforeEach(() => localStorage.clear())
describe('관심사 이야기 길', () => {
  it('scores books by distinct words in the chosen interest groups', () => {
    expect(interestScore(['cat', 'dog', 'cat', 'cup'], ['animal'])).toBe(2)
    expect(interestScore(['cat'], [])).toBe(0)
  })
  it('moves matching books forward without dropping or reordering ties', () => {
    const books = [{ id: 'a', words: ['cup'] }, { id: 'b', words: ['bread', 'milk'] }, { id: 'c', words: ['bed'] }, { id: 'd', words: ['cake'] }]
    expect(orderByInterest(books, book => book.words, ['food']).map(book => book.id)).toEqual(['b', 'd', 'a', 'c'])
    expect(orderByInterest(books, book => book.words, []).map(book => book.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('stores at most two known interests per child on this device', () => {
    writeInterests('c1', ['animal', 'food', 'sky'] as never)
    expect(readInterests('c1')).toEqual(['animal', 'food'])
    localStorage.setItem('everyen-play-interests:c2', '["dinosaur","sky"]')
    expect(readInterests('c2')).toEqual(['sky'])
  })
})
