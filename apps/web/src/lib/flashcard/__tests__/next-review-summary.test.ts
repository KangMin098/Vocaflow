// apps/web/src/lib/flashcard/__tests__/next-review-summary.test.ts
import { describe, expect, it } from 'vitest'

import { summarizeNextReviews } from '../next-review-summary'

const now = new Date(2026, 10, 13, 10, 0)
const at = (days: number, h = 9) => new Date(2026, 10, 13 + days, h, 0)

describe('summarizeNextReviews', () => {
  it('groups by local day and counts strengthened words', () => {
    const s = summarizeNextReviews(
      [
        { word: 'a', nextReviewAt: at(0, 10), stabilityDelta: 0.1 },
        { word: 'b', nextReviewAt: at(1), stabilityDelta: 1 },
        { word: 'c', nextReviewAt: at(5), stabilityDelta: 2 },
        { word: 'd', nextReviewAt: at(20), stabilityDelta: -1 },
      ],
      now,
    )
    expect(s.total).toBe(4)
    expect(s.strengthened).toBe(3)
    expect(s.buckets.map((b) => [b.id, b.words])).toEqual([
      ['today', ['a']],
      ['tomorrow', ['b']],
      ['week', ['c']],
      ['later', ['d']],
    ])
  })

  it('keeps only the last rating per word and drops empty buckets / missing dates', () => {
    const s = summarizeNextReviews(
      [
        { word: 'a', nextReviewAt: at(0), stabilityDelta: -1 },
        { word: 'a', nextReviewAt: at(3), stabilityDelta: 1 },
        { word: 'x', nextReviewAt: null, stabilityDelta: 1 },
      ],
      now,
    )
    expect(s.total).toBe(1)
    expect(s.buckets).toEqual([{ id: 'week', label: '2~7일 안', words: ['a'] }])
  })
})
