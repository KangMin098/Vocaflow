// apps/web/src/lib/play-factory/__tests__/premeet-book-count.test.ts
// 계약 판 5: premeet.words[].book_count(발행 책 등장 권수, 선택) — 옛 판 견본은 그대로 읽힌다.
import { describe, expect, it } from 'vitest'

import { bookFrequencyOf, readPremeet, withBookCounts } from '../story-words'

describe('판 5: premeet book_count', () => {
  it('옛 판(book_count 없음) 견본은 칸 없이 그대로 읽힌다', () => {
    const p = readPremeet({ premeet: { words: [{ word: 'Cone', layer: 'story', page: 2, clips: ['word/cone', 'word/cone@b'] }], names: ['Gappu'] } })
    expect(p.words).toEqual([{ word: 'cone', layer: 'story', page: 2, clips: ['word/cone', 'word/cone@b'] }])
    expect('book_count' in p.words[0]).toBe(false)
  })

  it('정수 0 이상만 읽고 나머지는 버린다', () => {
    const p = readPremeet({ premeet: { words: [{ word: 'a', page: 1, book_count: 3 }, { word: 'b', page: 1, book_count: 0 }, { word: 'c', page: 1, book_count: -1 }, { word: 'd', page: 1, book_count: 2.5 }, { word: 'e', page: 1, book_count: '4' }], names: [] } })
    expect(p.words.map((w) => w.book_count)).toEqual([3, 0, undefined, undefined, undefined])
  })

  it('withBookCounts: 발행 책 권수(모집단에 없으면 0), 다른 칸 보존, 다시 읽어도 같다', () => {
    const freq = bookFrequencyOf([{ tokens: ['loom', 'tree', 'loom'] }, { tokens: ['loom'] }, { tokens: ['loom', 'tree'] }])
    const filled = withBookCounts({ words: [{ word: 'Loom', layer: 'story', page: 1, read_as: 'x' }, { word: 'shuttle', layer: 'story', page: 2 }], names: ['Ana'] }, freq)
    expect(filled.words.map((w) => [w.word, w.book_count])).toEqual([['Loom', 3], ['shuttle', 0]])
    expect(filled.names).toEqual(['Ana'])
    expect(filled.words[0].read_as).toBe('x')
    expect(readPremeet({ premeet: filled }).words.map((w) => w.book_count)).toEqual([3, 0])
  })
})
