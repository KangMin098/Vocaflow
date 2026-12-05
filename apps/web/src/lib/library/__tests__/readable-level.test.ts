// apps/web/src/lib/library/__tests__/readable-level.test.ts
import { describe, expect, it } from 'vitest'

import {
  READABLE_THRESHOLD,
  comfortableFromV,
  coverageAt,
  judgeByReadableLevel,
  judgeReadable,
  readableFromV,
  readableLabel,
} from '../readable-level'
import { judgeArticleIPlusOne, judgeBookFit } from '../i-plus-one'
import { rankBooks, scoreBook } from '../recommend-books'
import type { PublishedBook } from '../published-book'

const cov = { '1': 60, '2': 75, '3': 88, '4': 94, '5': 95.5, '6': 98.2, '7': 99, '8': 99.5, '9': 99.8, '10': 100 }

describe('readable-level', () => {
  it('95% / 98% 를 처음 넘는 칸', () => {
    expect(READABLE_THRESHOLD).toBe(95)
    expect(readableFromV(cov)).toBe(5)
    expect(comfortableFromV(cov)).toBe(6)
    expect(readableFromV(null)).toBeNull()
  })
  it('V0 커버리지는 0, V11 이상은 V10 값', () => {
    expect(coverageAt(cov, 0)).toBe(0)
    expect(coverageAt(cov, 12)).toBe(100)
  })
  it('judgeReadable 경계', () => {
    expect(judgeReadable(cov, 6).fit).toBe('comfortable')
    expect(judgeReadable(cov, 5).fit).toBe('readable')
    expect(judgeReadable(cov, 4).fit).toBe('stretch')
    expect(judgeReadable(cov, 3).fit).toBe('hard')
    expect(judgeReadable(cov, null).fit).toBe('unknown')
  })
  it('judgeByReadableLevel — 칸 차이', () => {
    expect(judgeByReadableLevel(5, 6)).toBe('comfortable')
    expect(judgeByReadableLevel(5, 5)).toBe('readable')
    expect(judgeByReadableLevel(5, 4)).toBe('stretch')
    expect(judgeByReadableLevel(5, 3)).toBe('hard')
    expect(judgeByReadableLevel(null, 3)).toBe('unknown')
    expect(judgeByReadableLevel(1, 0)).toBe('stretch')
  })
  it('라벨', () => {
    expect(readableLabel(4)).toBe('V4부터 읽혀요')
    expect(readableLabel(null)).toBe('읽히는 칸 미측정')
  })
})

describe('judgeBookFit — readable_from_v 우선, 없으면 예전 커버리지', () => {
  it('readable_from_v 로 판정한다(커버리지 jsonb 없이)', () => {
    expect(judgeBookFit({ readable_from_v: 5 }, 5)?.tier).toBe('ideal')
    expect(judgeBookFit({ readable_from_v: 5 }, 7)?.tier).toBe('easy')
    expect(judgeBookFit({ readable_from_v: 5 }, 4)?.tier).toBe('challenge')
    expect(judgeBookFit({ readable_from_v: 8 }, 4)?.tier).toBe('hard')
    expect(judgeBookFit({ readable_from_v: 5 }, 5)?.method).toBe('readable')
  })
  it('readable_from_v 가 null 이면 예전 임계(85/95/98)', () => {
    const f = judgeBookFit({ readable_from_v: null, lexical_coverage: { '5': 96 } }, 5)
    expect(f?.tier).toBe('ideal')
    expect(f?.method).toBe('coverage')
    expect(f?.coverage).toBe(96)
  })
  it('미진단은 null, V0 진단은 판정한다', () => {
    expect(judgeBookFit({ readable_from_v: 3 }, null)).toBeNull()
    expect(judgeBookFit({ readable_from_v: 3 }, 0)).toBeNull() // 옛 호출부: 0 = 미진단
    expect(judgeBookFit({ readable_from_v: 1 }, 0, true)?.tier).toBe('challenge')
    expect(judgeBookFit({ readable_from_v: 4 }, 0, true)?.tier).toBe('hard')
  })
})

describe('judgeArticleIPlusOne — 커버리지 방식', () => {
  it('lexical_coverage 가 있으면 article_v_level 보다 우선한다', () => {
    // article_v_level 만 보면 gap +3 = hard 지만 커버리지로는 V5 에서 95.5% = ideal
    const fit = judgeArticleIPlusOne({ article_v_level: 8, lexical_coverage: cov }, 5)
    expect(fit?.tier).toBe('ideal')
    expect(fit?.gap).toBe(1)
  })
  it('커버리지가 없고 readable_from_v 만 있으면 칸 차이', () => {
    expect(judgeArticleIPlusOne({ article_v_level: 9, readable_from_v: 4 }, 5)?.tier).toBe('easy')
  })
  it('둘 다 없으면 예전 갭(+1 딱 맞아요)', () => {
    expect(judgeArticleIPlusOne({ article_v_level: 6 }, 5)?.tier).toBe('ideal')
    expect(judgeArticleIPlusOne(null, 5)).toBeNull()
  })
  it('미진단은 V5 baseline, V0 진단은 V0', () => {
    expect(judgeArticleIPlusOne({ article_v_level: 6 }, null)?.effectiveUserVLevel).toBe(5)
    expect(judgeArticleIPlusOne({ article_v_level: 6 }, 0, true)?.effectiveUserVLevel).toBe(0)
  })
})

function book(over: Partial<PublishedBook> & { id: string }): PublishedBook {
  return {
    title: over.id, author: null, cefr_level: null, cefr_band: null,
    book_v_level: 6, word_count: 1000, chapter_count: 5, reading_minutes: 120, ...over,
  }
}

describe('recommend-books — readable_from_v 판정', () => {
  const ctx = { userVLevel: 5, userMastery: 'cold' as const }
  it('readable_from_v 로 ideal > challenge > easy > hard', () => {
    const order = rankBooks(
      [
        book({ id: 'hard', readable_from_v: 9 }),
        book({ id: 'easy', readable_from_v: 3 }),
        book({ id: 'ideal', readable_from_v: 5 }),
        book({ id: 'challenge', readable_from_v: 6 }),
      ],
      ctx,
    ).map((r) => r.book.id)
    expect(order).toEqual(['ideal', 'challenge', 'easy', 'hard'])
  })
  it('V0 진단자는 미진단 fallback 이 아니라 V0 판정을 받는다', () => {
    const v0 = { userVLevel: 0, diagnosed: true, userMastery: 'cold' as const }
    const un = { userVLevel: null, userMastery: 'cold' as const }
    const b = book({ id: 'a', readable_from_v: 1, book_v_level: 1 })
    expect(scoreBook(b, v0).reasons).toContain('도전적')
    expect(scoreBook(b, un).reasons).not.toContain('도전적')
  })
})

describe('그림책의 자', () => {
  it('isPictureBook — 출처·형식 + 600낱말 미만', async () => {
    const { isPictureBook } = await import('../readable-level')
    expect(isPictureBook({ source: 'storyweaver', wordCount: 200 })).toBe(true)
    expect(isPictureBook({ source: 'gdl', wordCount: 599 })).toBe(true)
    expect(isPictureBook({ source: 'storyweaver', wordCount: 600 })).toBe(false)
    expect(isPictureBook({ source: 'standard_ebooks', isPictureBook: true, wordCount: 100 })).toBe(true)
    expect(isPictureBook({ source: 'standard_ebooks', wordCount: 100 })).toBe(false)
    expect(isPictureBook({ source: 'book_dash', wordCount: null })).toBe(false)
  })

  it('모르는 낱말이 명사 5종 이하이고 문장틀 95% 이면 그 칸', async () => {
    const { pictureBookReadableFromV } = await import('../readable-level')
    const toks = [
      { lemma: 'the', freq: 20, v_level: 1, isNounOrOnomatopoeia: false },
      { lemma: 'go', freq: 10, v_level: 1, isNounOrOnomatopoeia: false },
      { lemma: 'big', freq: 5, v_level: 2, isNounOrOnomatopoeia: false },
      { lemma: 'squid', freq: 9, v_level: 9, isNounOrOnomatopoeia: true },
      { lemma: 'tick', freq: 18, v_level: 8, isNounOrOnomatopoeia: true },
    ]
    expect(pictureBookReadableFromV(toks)).toEqual({ v: 2, newWordTypes: 2 })
  })

  it('품사 모름은 명사 아님 — 모르면 그 칸은 안 된다', async () => {
    const { pictureBookReadableFromV } = await import('../readable-level')
    const toks = [
      { lemma: 'the', freq: 30, v_level: 1, isNounOrOnomatopoeia: false },
      { lemma: 'thud', freq: 1, v_level: 9, isNounOrOnomatopoeia: null },
    ]
    expect(pictureBookReadableFromV(toks)).toEqual({ v: 9, newWordTypes: 0 })
  })

  it('명사가 6종 모르면 칸이 올라간다', async () => {
    const { pictureBookReadableFromV } = await import('../readable-level')
    const nouns = ['a', 'b', 'c', 'd', 'e', 'f'].map((l, i) => ({ lemma: l, freq: 1, v_level: 5 + i, isNounOrOnomatopoeia: true }))
    const toks = [{ lemma: 'is', freq: 10, v_level: 1, isNounOrOnomatopoeia: false }, ...nouns]
    expect(pictureBookReadableFromV(toks)).toEqual({ v: 5, newWordTypes: 5 })
  })

  it('V0 — 전부 명사이고 5종 이하면 V0', async () => {
    const { pictureBookReadableFromV } = await import('../readable-level')
    expect(pictureBookReadableFromV([{ lemma: 'cat', freq: 3, v_level: 1, isNounOrOnomatopoeia: true }])).toEqual({ v: 0, newWordTypes: 1 })
    expect(pictureBookReadableFromV([])).toEqual({ v: null, newWordTypes: null })
  })

  it('표기에 방식이 드러난다', async () => {
    const { readableLabelWithMethod } = await import('../readable-level')
    expect(readableLabelWithMethod(2, 'picture_book', 4)).toBe('V2부터 읽혀요 · 그림과 함께 새 낱말 4개')
    expect(readableLabelWithMethod(6, 'coverage95', 3)).toBe('V6부터 읽혀요')
  })
})
