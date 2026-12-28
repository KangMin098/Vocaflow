// apps/web/src/components/kids/papercut/motion/day/__tests__/turn.test.ts
import { describe, expect, it } from 'vitest'
import { TURN_EDGE, TURN_OF, TURN_S, TURN_STILL_S, turnAt } from '../turn-scene'

describe('활동 사이의 이음', () => {
  it('덮고 여는 데 0.6초를 넘지 않는다(움직임 줄이기도)', () => { expect(TURN_S.cover + TURN_S.open).toBeLessThanOrEqual(0.6); expect(TURN_STILL_S * 2).toBeLessThanOrEqual(0.6) })
  it('무리마다 다르다', () => { expect(new Set(Object.values(TURN_OF)).size).toBe(3) })
  it('처음과 끝에는 화면 밖, 덮는 순간에는 화면을 다 덮는다', () => {
    for (const [w, h] of [[1180, 820], [820, 1180], [390, 844]]) for (const kind of Object.values(TURN_OF)) {
      const u = Math.max(w / 1280, h / 800), e = TURN_EDGE * u, away = (t: number) => { const p = turnAt(kind, t, w, h, u); return Math.abs(p.x) >= w + e - 0.01 || p.y >= h + e - 0.01 }
      expect(away(0), kind).toBe(true); expect(away(2), kind).toBe(true); const p = turnAt(kind, 1, w, h, u); expect(p.x, kind).toBeCloseTo(0); expect(p.y, kind).toBeCloseTo(0)
    }
  })
})
