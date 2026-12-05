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

describe('함께 읽는 칸', () => {
  it('readAlongFromV — 85% 에 닿는 가장 낮은 칸', async () => {
    const { readAlongFromV, readableFromV, READ_ALONG_THRESHOLD } = await import('../readable-level')
    expect(READ_ALONG_THRESHOLD).toBe(85)
    const cov = { '1': 70, '2': 86, '3': 90, '4': 96 }
    expect(readAlongFromV(cov)).toBe(2)
    expect(readableFromV(cov)).toBe(4)
    expect(readAlongFromV({ '1': 84.9 })).toBeNull()
    expect(readAlongFromV(null)).toBeNull()
  })

  it('표기 — 함께 읽기 · 혼자 읽기', async () => {
    const { readAlongLabel, readAloneLabel } = await import('../readable-level')
    expect(readAlongLabel(2, 9)).toBe('V2부터 함께 읽어요 · 새 낱말 9개')
    expect(readAlongLabel(2, 0)).toBe('V2부터 함께 읽어요')
    expect(readAlongLabel(null, 3)).toBe('함께 읽는 칸 미측정')
    expect(readAloneLabel(2)).toBe('V2부터 혼자 읽혀요')
    expect(readAloneLabel(null)).toBe('혼자 읽는 칸 미측정')
  })
})
