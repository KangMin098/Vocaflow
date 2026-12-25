// apps/web/src/components/kids/papercut/game-art/__tests__/island2-layout.test.ts
// 15회차 — 섬 2 길 그림(island2-level-map)에서 잰 자리가 그림 안에 있고, 그림에 그려진 원 수(5·6·6·5·5)와 같으며, 맞는 섬만 그 그림 지도로 그린다.
import { describe, expect, it } from 'vitest'
import { ISLAND1_LAYOUT, ISLAND2_LAYOUT, fitsLayout } from '../GameMap'
import { GAME_ASSETS } from '../assets.generated'

const levels = (...sizes: number[]) => sizes.map((n, i) => ({ unitIds: Array.from({ length: n }, (_, k) => `u${i}-${k}`) }))

describe('섬 2 길 그림 자리', () => {
  it('바탕 그림이 앱 그림 목록(판정 통과)에 있다', () => {
    expect(ISLAND2_LAYOUT.bg in GAME_ASSETS).toBe(true)
  })
  it('구역 다섯 · 구역마다 그려진 원 수만큼 자리', () => {
    expect(ISLAND2_LAYOUT.spots.map(row => row.length)).toEqual([5, 6, 6, 5, 5])
    expect(ISLAND2_LAYOUT.gates).toHaveLength(5)
  })
  it('모든 자리·문·꼭대기·선착장이 그림 안(0~100%)', () => {
    const pts = [...ISLAND2_LAYOUT.spots.flat(), ...ISLAND2_LAYOUT.gates, ISLAND2_LAYOUT.summit, ISLAND2_LAYOUT.dock, ...ISLAND2_LAYOUT.line.flat()]
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(100)
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(100)
    }
  })
  it('자리끼리 겹치지 않는다(자리 그림 지름보다 멀다)', () => {
    const all = ISLAND2_LAYOUT.spots.flat()
    let min = Infinity
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const dx = all[i][0] - all[j][0], dy = (all[i][1] - all[j][1]) / 1.5 // 그림 3:2 — 세로 % 를 가로 % 로
      min = Math.min(min, Math.hypot(dx, dy))
    }
    expect(min).toBeGreaterThan(ISLAND2_LAYOUT.nodePct)
  })
  it('맞는 섬만 그림 지도(층 ≤ 5 · 층마다 그 구역 원 수 이하)', () => {
    expect(fitsLayout(levels(5, 6, 6, 5, 5), ISLAND2_LAYOUT)).toBe(true)
    expect(fitsLayout(levels(3, 3), ISLAND2_LAYOUT)).toBe(true)
    expect(fitsLayout(levels(6), ISLAND2_LAYOUT)).toBe(false)
    expect(fitsLayout(levels(1, 1, 1, 1, 1, 1), ISLAND2_LAYOUT)).toBe(false)
    expect(fitsLayout(levels(6, 6, 6, 6, 6), ISLAND1_LAYOUT)).toBe(true)
  })
})
