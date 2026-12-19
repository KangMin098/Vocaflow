// apps/web/src/components/kids/trace-coverage.ts
// 따라 쓰기 「길 밝히기」: 아이가 그린 선이 글자 길의 어느 칸을 지났는지 센다.
// 채점이 아니다 — 숙달·정답 기록에 넣지 않고, 화면에서 지나간 길에 불이 켜지는 즉시 피드백에만 쓴다.
export type Point = readonly [number, number]

/** 길(점 목록)의 각 칸이 그린 점 가운데 하나와 radius 안에 있으면 켜진다. */
export function traceCoverage(road: readonly Point[], ink: readonly Point[], radius: number): { lit: boolean[]; ratio: number } {
  const r2 = radius * radius
  const lit = road.map(([x, y]) => ink.some(([ix, iy]) => (ix - x) ** 2 + (iy - y) ** 2 <= r2))
  return { lit, ratio: road.length ? lit.filter(Boolean).length / road.length : 0 }
}

/** 이만큼 밝히면 「길을 다 밝혔어요」 — 손가락은 굵고 흔들리므로 조금 덜 엄격하다. */
export const TRACE_DONE_RATIO = 0.8

/** 완성까지 몇 번째 4분의 1에 왔는가(0~4). 1·2·3 은 진행음, 4 는 완성(별)이다. */
export function traceMilestone(ratio: number): number {
  if (!(ratio > 0)) return 0
  return Math.max(0, Math.min(4, Math.floor(ratio / TRACE_DONE_RATIO * 4 + 1e-9)))
}
export const traceRadius = (pointerType: string) => (pointerType === 'pen' ? 24 : 32)

/** 펜은 누르는 힘에 따라 굵게(6~16), 손가락·마우스는 고른 굵기. */
export function inkWidth(pointerType: string, pressure: number): number {
  if (pointerType !== 'pen') return 12
  const p = pressure > 0 && pressure <= 1 ? pressure : 0.5
  return Math.round(6 + p * 10)
}

/** 그린 선 사이를 메워 빠르게 그어도 길 칸을 건너뛰지 않게 한다(간격 step 이하로). */
export function densify(points: readonly Point[], step = 8): Point[] {
  const out: Point[] = []
  points.forEach((point, index) => {
    const previous = points[index - 1]
    if (previous) {
      const distance = Math.hypot(point[0] - previous[0], point[1] - previous[1])
      for (let i = 1; i < Math.floor(distance / step); i++) {
        const t = (i * step) / distance
        out.push([previous[0] + (point[0] - previous[0]) * t, previous[1] + (point[1] - previous[1]) * t])
      }
    }
    out.push(point)
  })
  return out
}
