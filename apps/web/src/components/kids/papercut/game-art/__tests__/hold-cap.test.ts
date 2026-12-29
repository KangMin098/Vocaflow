// apps/web/src/components/kids/papercut/game-art/__tests__/hold-cap.test.ts
// 붙잡기 상한(r10) — 상한은 걷기 쪽 기다림 합에서 끌어내고, 그 합보다 넉넉히 길어야 한다(옛 2900ms 는 합 ≈2830 과 70ms 차이였다)
import { describe, expect, it } from 'vitest'
import { HOLD_MARGIN_MS, HOLD_MAX_MS, RELEASE_WAIT_MAX_MS } from '../hold'

describe('붙잡기 상한', () => {
  it('걷기 기다림 합 + 여유에서 끌어낸다', () => {
    expect(HOLD_MAX_MS).toBe(RELEASE_WAIT_MAX_MS + HOLD_MARGIN_MS)
  })
  it('여유가 느린 기기 몫(0.5초) 이상이다', () => {
    expect(HOLD_MARGIN_MS).toBeGreaterThanOrEqual(500)
    expect(HOLD_MAX_MS - RELEASE_WAIT_MAX_MS).toBeGreaterThanOrEqual(500)
  })
  it('기다림 합은 큰 그림 풀기 상한(2초)보다 길다', () => {
    expect(RELEASE_WAIT_MAX_MS).toBeGreaterThan(2000)
  })
})
