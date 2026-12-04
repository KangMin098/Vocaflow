// apps/web/src/lib/library/__tests__/rights-review.test.ts
import { describe, expect, it } from 'vitest'

import { countRightsReview, matchesRightsReviewFilter, rightsReviewAction, rightsReviewBadge } from '../rights-review'

const hide = { kr_protected: true, action: 'hide_before_public_launch', free_from: '2047-01-01' }
const keep = { kr_protected: true, action: 'keep_takedown_on_request', free_from: '2035-01-01' }

describe('rights-review', () => {
  it('알 수 없는 action 은 표지 없음으로 본다', () => {
    expect(rightsReviewAction({ action: 'archive' })).toBeNull()
    expect(rightsReviewAction(null)).toBeNull()
    expect(rightsReviewAction(hide)).toBe('hide_before_public_launch')
  })

  it('필터 — all · 각 action · none', () => {
    expect(matchesRightsReviewFilter(hide, 'all')).toBe(true)
    expect(matchesRightsReviewFilter(hide, 'hide_before_public_launch')).toBe(true)
    expect(matchesRightsReviewFilter(keep, 'hide_before_public_launch')).toBe(false)
    expect(matchesRightsReviewFilter(undefined, 'none')).toBe(true)
    expect(matchesRightsReviewFilter(keep, 'none')).toBe(false)
  })

  it('개수와 배지', () => {
    expect(countRightsReview([{ rights_review: hide }, { rights_review: keep }, { rights_review: null }, {}])).toEqual({
      hide_before_public_launch: 1, keep_takedown_on_request: 1, none: 2,
    })
    expect(rightsReviewBadge(hide)).toBe('공개 전 숨김 · 2047~')
    expect(rightsReviewBadge({ action: 'keep_takedown_on_request' })).toBe('요청 시 내림')
    expect(rightsReviewBadge(null)).toBeNull()
  })
})
