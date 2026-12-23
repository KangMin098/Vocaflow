// apps/web/src/components/kids/papercut/motion/pip-mesh.ts
// 핍 그물 변형(정본 §8.3 나 · 모션 지시 §2) — 무게 지도(pip-weights.ts, 자세 그림마다 색으로 나눈 부위)로 꼭짓점마다 부위를 정하고
//   머리(깃 포함)는 목을 축으로 기울고 손가락 쪽으로 살짝 돈다 · 깃은 머리 가운데에서 멀수록 더 흔들린다 · 꼬리는 뿌리를 축으로 흔든다.
// 계산만 한다(Pixi 없음) — 장면은 결과를 그물 위치 버퍼에 쓴다. 시계는 밖에서 넘긴다(검사가 한 칸씩 넘긴다).
import { PIP_WEIGHT_GRID, PIP_WEIGHTS, type PipWeights } from './pip-weights'

export type PipPart = 'h' | 'g' | 'b' | 'a' | 't' | 'l' | '.'
export const PIP_MESH_COLS = 18
export const PIP_MESH_ROWS = 20

/** 그림 주소에서 자세 이름(pip-pose-…)을 찾는다 — 무게 지도가 없으면 null */
export function poseOf(url: string): string | null {
  const m = /pip-(?:pose-[a-z]+(?:-[a-z])?|eyes-closed|mouth-[a-z])/.exec(url)
  return m && PIP_WEIGHTS[m[0]] ? m[0] : null
}

/** 꼭짓점(cols×rows, 0..1 격자)마다 부위. 빈칸 꼭짓점은 둘레 3×3 칸의 가장 많은 부위(가장자리 찢어짐 방지) */
export function vertexParts(w: PipWeights, cols = PIP_MESH_COLS, rows = PIP_MESH_ROWS): PipPart[] {
  const N = PIP_WEIGHT_GRID
  const at = (gx: number, gy: number): PipPart => (gx < 0 || gy < 0 || gx >= N || gy >= N ? '.' : (w.rows[gy][gx] as PipPart))
  const out: PipPart[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const gx = Math.min(N - 1, Math.round((c / (cols - 1)) * (N - 1)))
      const gy = Math.min(N - 1, Math.round((r / (rows - 1)) * (N - 1)))
      let p = at(gx, gy)
      if (p === '.') {
        const cnt: Partial<Record<PipPart, number>> = {}
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const q = at(gx + dx, gy + dy); if (q !== '.') cnt[q] = (cnt[q] ?? 0) + 1 }
        const best = (Object.entries(cnt) as [PipPart, number][]).sort((a, b) => b[1] - a[1])[0]
        // 빈칸은 목 위면 머리로(깃 끝이 머리와 같이 돈다), 아니면 이웃 부위
        p = best ? best[0] : (r / (rows - 1)) * 100 < w.anchors.neck[1] ? 'h' : '.'
      }
      out.push(p)
    }
  }
  return out
}

export type PipPoseState = {
  /** 초 */
  now: number
  /** -1..1 손가락 쪽 보기(x) */
  lookX: number
  /** 0..1 늘 움직임 크기(듣는 동안 줄어든다) */
  amount: number
}

/**
 * 쉬는 꼭짓점(rest, 그림 화소 좌표 x,y 번갈아) → 변형 꼭짓점. 크기는 화소 그대로(장면이 scale 로 키운다).
 * 머리 각 ≤ 0.055rad · 깃 흔들림 ≤ 그림 폭 1.1% · 꼬리 각 ≤ 0.09rad — 몸통·다리는 움직이지 않는다(발이 땅에 붙어 있다).
 */
export function deformPip(rest: Float32Array, parts: PipPart[], w: PipWeights, texW: number, texH: number, s: PipPoseState, out: Float32Array): Float32Array {
  const nx = (w.anchors.neck[0] / 100) * texW, ny = (w.anchors.neck[1] / 100) * texH
  const hx = (w.anchors.head[0] / 100) * texW
  const tr = w.anchors.tailRoot
  const tx = tr ? (tr[0] / 100) * texW : 0, ty = tr ? (tr[1] / 100) * texH : 0
  const headA = (Math.sin(s.now * 0.9) * 0.02 + s.lookX * 0.035) * s.amount
  const tailA = Math.sin(s.now * 1.7 + 0.6) * 0.09 * s.amount
  const cosH = Math.cos(headA), sinH = Math.sin(headA)
  const cosT = Math.cos(tailA), sinT = Math.sin(tailA)
  for (let i = 0; i < parts.length; i++) {
    const x = rest[i * 2], y = rest[i * 2 + 1]
    const p = parts[i]
    let ox = x, oy = y
    if (p === 'h' || p === 'g') {
      const dx = x - nx, dy = y - ny
      ox = nx + dx * cosH - dy * sinH + s.lookX * texW * 0.008 * s.amount
      oy = ny + dx * sinH + dy * cosH
      if (p === 'g') {
        const far = Math.min(1, Math.abs(x - hx) / (texW * 0.3))
        ox += Math.sin(s.now * 2.3 + y * 0.02) * texW * 0.011 * far * s.amount
        oy += Math.cos(s.now * 2.3 + x * 0.02) * texH * 0.006 * far * s.amount
      }
    } else if (p === 't' && tr) {
      const dx = x - tx, dy = y - ty
      const far = Math.min(1, Math.hypot(dx, dy) / (texW * 0.25))
      const c = 1 + (cosT - 1) * far, sn = sinT * far
      ox = tx + dx * c - dy * sn
      oy = ty + dx * sn + dy * c
    }
    out[i * 2] = ox
    out[i * 2 + 1] = oy
  }
  return out
}
