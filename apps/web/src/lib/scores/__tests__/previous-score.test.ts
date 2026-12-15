// apps/web/src/lib/scores/__tests__/previous-score.test.ts
// 완료 화면 「지난번 대비」 비교 — 첫 세션은 숨김, 오름/같음/내림, 반올림.
import { describe, expect, it } from 'vitest'

import { compareToPrevious } from '../previous-score'

describe('compareToPrevious', () => {
  it('이전 값이 없으면 null', () => {
    expect(compareToPrevious(80, null)).toBeNull()
    expect(compareToPrevious(80, undefined)).toBeNull()
    expect(compareToPrevious(80, Number.NaN)).toBeNull()
  })
  it('오름 · 같음 · 내림', () => {
    expect(compareToPrevious(85, 72)).toEqual({ previous: 72, current: 85, delta: 13, tone: 'up' })
    expect(compareToPrevious(70, 70.2)).toEqual({ previous: 70, current: 70, delta: 0, tone: 'same' })
    expect(compareToPrevious(60, 75)).toMatchObject({ delta: -15, tone: 'down' })
  })
})
