// apps/web/src/components/kids/papercut/game-art/__tests__/island1-path.test.ts
// 그림 보완 지시 §2 — 섬 1 자리 서른이 잰 길 중심선 위에 있는가(네 화면 크기에서 px 로), 문과 떨어졌는가, 구역 안에서 고르게 놓였는가.
// 무대는 그림 비율(3:2)을 지키며 화면을 덮는다(game-map.css .gm-stage: width = max(100vw, 100vh × 1.5)).
import { describe, expect, it } from 'vitest'
import { PathFollower } from '../../motion/core'
import { ISLAND1_PATH_ASPECT, ISLAND1_PATH_GATES, ISLAND1_PATH_LINE, ISLAND1_PATH_SPOTS, ISLAND1_PATH_WIDTH_PCT } from '../island1-path'

const SIZES = [[1194, 834], [1024, 768], [1180, 820], [1366, 1024]] as const
const stage = (vw: number, vh: number) => { const w = Math.max(vw, vh * ISLAND1_PATH_ASPECT); return { w, h: w / ISLAND1_PATH_ASPECT } }
const line = new PathFollower(ISLAND1_PATH_LINE.flat().map(([x, y]) => ({ x, y })))

describe('island 1 path spots (ROUND2 §2)', () => {
  it('has five zones of six spots', () => {
    expect(ISLAND1_PATH_SPOTS).toHaveLength(5)
    for (const z of ISLAND1_PATH_SPOTS) expect(z).toHaveLength(6)
    expect(ISLAND1_PATH_GATES).toHaveLength(5)
  })

  for (const [vw, vh] of SIZES) {
    it(`every spot sits on the path centreline at ${vw}×${vh}`, () => {
      const { w, h } = stage(vw, vh)
      const pathPx = (ISLAND1_PATH_WIDTH_PCT / 100) * w
      // px 로 재기 위해 % 좌표를 무대 px 로 바꾼 길에서 가장 가까운 거리
      const pxLine = new PathFollower(line.points.map(p => ({ x: (p.x / 100) * w, y: (p.y / 100) * h })))
      const worst = Math.max(...ISLAND1_PATH_SPOTS.flat().map(([x, y]) => pxLine.nearest({ x: (x / 100) * w, y: (y / 100) * h }).distance))
      // 자리 가운데가 길 폭의 15% 안(자리 지름은 길 폭의 1.2배라 가장자리 넘침이 보이지 않는다)
      expect(worst).toBeLessThanOrEqual(pathPx * 0.15)
      // 자리 지름(길 폭 × 1.2)이 너무 작지 않다 — 누름 칸은 따로 64px 이상
      expect(pathPx * 1.2).toBeGreaterThan(30)
    })
  }

  it('keeps spots clear of the gates', () => {
    const { w, h } = stage(1194, 834)
    const pathPx = (ISLAND1_PATH_WIDTH_PCT / 100) * w
    for (const [x, y] of ISLAND1_PATH_SPOTS.flat()) {
      const d = Math.min(...ISLAND1_PATH_GATES.map(([gx, gy]) => Math.hypot(((gx - x) / 100) * w, ((gy - y) / 100) * h)))
      expect(d).toBeGreaterThanOrEqual(pathPx)
    }
  })

  it('spaces the six spots of each zone evenly along the path', () => {
    for (const zone of ISLAND1_PATH_SPOTS) {
      const t = zone.map(([x, y]) => line.nearest({ x, y }).t)
      const gaps = t.slice(1).map((v, i) => v - t[i])
      expect(Math.min(...gaps)).toBeGreaterThan(0)
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
      for (const g of gaps) expect(Math.abs(g - mean) / mean).toBeLessThan(0.2)
    }
  })
})
