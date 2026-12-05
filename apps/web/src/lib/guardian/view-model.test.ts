// apps/web/src/lib/guardian/view-model.test.ts
import { describe, expect, it } from 'vitest'

import { GUARDIAN_CLOSED_LINKS, activeChildIds, isGuardianViewEnabled, rungLabel, summarizeWeek, weekRange } from './view-model'

describe('isGuardianViewEnabled', () => {
  it('기본 꺼짐 · 정확히 true 만 켜짐', () => {
    expect(isGuardianViewEnabled({})).toBe(false)
    expect(isGuardianViewEnabled({ GUARDIAN_VIEW_ENABLED: '1' })).toBe(false)
    expect(isGuardianViewEnabled({ GUARDIAN_VIEW_ENABLED: 'TRUE' })).toBe(false)
    expect(isGuardianViewEnabled({ GUARDIAN_VIEW_ENABLED: 'true' })).toBe(true)
  })
})

describe('activeChildIds', () => {
  const g = 'g1'
  it('보호자 본인 · active 만 · 중복 제거', () => {
    expect(
      activeChildIds(
        [
          { guardian_user_id: g, child_user_id: 'c1', relation: 'parent', status: 'active' },
          { guardian_user_id: g, child_user_id: 'c1', relation: 'parent', status: 'active' },
          { guardian_user_id: g, child_user_id: 'c2', relation: 'parent', status: 'pending' },
          { guardian_user_id: g, child_user_id: 'c3', relation: 'parent', status: 'revoked' },
          { guardian_user_id: 'other', child_user_id: 'c4', relation: 'parent', status: 'active' },
          { guardian_user_id: 'c5', child_user_id: g, relation: 'parent', status: 'active' },
        ],
        g,
      ),
    ).toEqual(['c1'])
  })
})

describe('weekRange', () => {
  it('오늘 포함 7일', () => {
    expect(weekRange(new Date('2026-12-05T10:00:00Z'))).toEqual({ from: '2026-11-29', to: '2026-12-05' })
  })
})

describe('summarizeWeek', () => {
  const range = { from: '2026-11-29', to: '2026-12-05' }
  it('범위 · 자녀만 합산, 0 인 날은 활동일 아님', () => {
    const s = summarizeWeek(
      [
        { user_id: 'c1', date: '2026-11-29', total_minutes: 10, total_words: 5, total_reviews: 2 },
        { user_id: 'c1', date: '2026-12-01', total_minutes: 0, total_words: 0, total_reviews: 0 },
        { user_id: 'c1', date: '2026-12-05', total_minutes: null, total_words: 3, total_reviews: null },
        { user_id: 'c1', date: '2026-11-28', total_minutes: 99, total_words: 99, total_reviews: 99 },
        { user_id: 'c2', date: '2026-12-02', total_minutes: 7, total_words: 7, total_reviews: 7 },
      ],
      'c1',
      range,
    )
    expect(s).toEqual({ activeDays: 2, minutes: 10, words: 8, reviews: 2 })
  })
})

describe('rungLabel', () => {
  it('진단 전이면 칸을 지어내지 않는다', () => {
    expect(rungLabel(3, null)).toBe('진단 전')
    expect(rungLabel(null, '2026-12-01')).toBe('진단 전')
    expect(rungLabel(0, '2026-12-01')).toBe('V0')
  })
})

describe('GUARDIAN_CLOSED_LINKS — 깃발 꺼짐에도 막다른 길 없음', () => {
  it('열린 라우트로만 이어진다', () => {
    expect(GUARDIAN_CLOSED_LINKS.map((l) => l.href)).toEqual(['/dashboard', '/teacher'])
    for (const l of GUARDIAN_CLOSED_LINKS) expect(l.label.length).toBeGreaterThan(0)
  })
})
