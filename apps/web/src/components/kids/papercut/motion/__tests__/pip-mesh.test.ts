// apps/web/src/components/kids/papercut/motion/__tests__/pip-mesh.test.ts
// 핍 그물 변형 — 무게 지도로 머리·깃·꼬리만 움직이고 몸통·다리는 땅에 붙어 있는가, 움직임 크기 상한, 움직임 0이면 쉬는 자리.
import { describe, expect, it } from 'vitest'
import { deformPip, PIP_MESH_COLS, PIP_MESH_ROWS, poseOf, vertexParts } from '../pip-mesh'
import { PIP_WEIGHTS } from '../pip-weights'

const T = 1254
const rest = (() => {
  const a = new Float32Array(PIP_MESH_COLS * PIP_MESH_ROWS * 2)
  for (let r = 0; r < PIP_MESH_ROWS; r++) for (let c = 0; c < PIP_MESH_COLS; c++) { const i = (r * PIP_MESH_COLS + c) * 2; a[i] = (c / (PIP_MESH_COLS - 1)) * T; a[i + 1] = (r / (PIP_MESH_ROWS - 1)) * T }
  return a
})()

describe('pip weight maps', () => {
  it('has a weight map for every pose image with two eyes, a neck below the hat and feet near the bottom', () => {
    const poses = Object.keys(PIP_WEIGHTS)
    expect(poses.length).toBeGreaterThanOrEqual(10)
    for (const p of poses) {
      const a = PIP_WEIGHTS[p].anchors
      expect(a.eyes, p).toHaveLength(2)
      expect(a.neck[1], p).toBeGreaterThan(a.hatTop[1] + 20)
      expect(a.feet[1], p).toBeGreaterThan(88)
    }
  })
  it('finds the pose name in an asset url', () => {
    expect(poseOf('/kids/papercut/game/pip-pose-walk-b.webp')).toBe('pip-pose-walk-b')
    expect(poseOf('/kids/papercut/game/pip-pose-idle.abc123.webp')).toBe('pip-pose-idle')
    expect(poseOf('/kids/papercut/game/map-boat.webp')).toBeNull()
  })
})

describe('deformPip', () => {
  for (const pose of ['pip-pose-idle', 'pip-pose-walk-b', 'pip-pose-wave']) {
    const w = PIP_WEIGHTS[pose]
    const parts = vertexParts(w)
    it(`${pose}: head, gills and tail move; body and legs stay planted`, () => {
      expect(parts.filter(p => p === 'h').length).toBeGreaterThan(20)
      expect(parts.filter(p => p === 'g').length).toBeGreaterThan(4)
      let moved = { h: 0, g: 0, t: 0 }
      for (const now of [0.4, 1.3, 2.9]) {
        const out = deformPip(rest, parts, w, T, T, { now, lookX: 0.8, amount: 1 }, new Float32Array(rest.length))
        for (let i = 0; i < parts.length; i++) {
          const d = Math.hypot(out[i * 2] - rest[i * 2], out[i * 2 + 1] - rest[i * 2 + 1])
          const p = parts[i]
          if (p === 'b' || p === 'l' || p === 'a') expect(d).toBe(0)
          if (p === 'h' || p === 'g' || p === 't') moved = { ...moved, [p]: Math.max(moved[p], d) }
          // 어느 꼭짓점도 그림 폭의 5% 넘게 움직이지 않는다(찢어짐·튐 방지)
          expect(d).toBeLessThan(T * 0.05)
        }
      }
      expect(moved.h).toBeGreaterThan(2)
      expect(moved.g).toBeGreaterThan(moved.h * 0.5)
    })
    it(`${pose}: zero amount returns the rest mesh`, () => {
      const out = deformPip(rest, parts, w, T, T, { now: 3.3, lookX: 0, amount: 0 }, new Float32Array(rest.length))
      for (let i = 0; i < rest.length; i++) expect(out[i]).toBeCloseTo(rest[i], 4)
    })
  }
  it('aligns poses by the measured feet (walk frames land within 12% of image width of idle)', () => {
    const a = PIP_WEIGHTS['pip-pose-idle'].anchors.feet, b = PIP_WEIGHTS['pip-pose-walk-b'].anchors.feet
    expect(Math.abs(a[0] - b[0])).toBeLessThan(12)
    expect(Math.abs(a[1] - b[1])).toBeLessThan(4)
  })
})
