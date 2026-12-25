// apps/web/src/components/kids/papercut/motion/world/flag-spots.ts
// 섬 그림마다 길가의 깃발 자리 여섯(그림 안 0~1) — 배 대는 곳에서 큰 것까지 길을 따라. 한 레벨의 유닛 여섯과 같다.
export type FlagSpot = readonly [x: number, y: number]
export const FLAG_SPOTS: Readonly<Record<1 | 2 | 3 | 4 | 5 | 6, readonly FlagSpot[]>> = {
  1: [[0.29, 0.77], [0.45, 0.72], [0.67, 0.66], [0.52, 0.53], [0.30, 0.52], [0.42, 0.42]],
  2: [[0.29, 0.77], [0.44, 0.71], [0.65, 0.67], [0.50, 0.59], [0.36, 0.57], [0.61, 0.51]],
  3: [[0.27, 0.77], [0.08, 0.73], [0.12, 0.60], [0.69, 0.74], [0.87, 0.74], [0.84, 0.61]],
  4: [[0.29, 0.77], [0.46, 0.71], [0.80, 0.73], [0.74, 0.55], [0.33, 0.52], [0.61, 0.49]],
  5: [[0.18, 0.76], [0.35, 0.72], [0.27, 0.62], [0.46, 0.63], [0.36, 0.54], [0.57, 0.53]],
  6: [[0.24, 0.80], [0.42, 0.76], [0.66, 0.72], [0.55, 0.60], [0.34, 0.60], [0.50, 0.50]],
}
/** 깃발 셋의 색 차례와 천의 가운데(그림 안 0~1) · 천 너비 */
export const FLAG_CLOTH = [{ x: 0.55, y: 0.33, w: 0.36 }, { x: 0.60, y: 0.33, w: 0.36 }, { x: 0.58, y: 0.33, w: 0.36 }] as const
/** 이 유닛이 레벨의 몇째인가(1~6) → 이미 선 깃발 수와 레벨이 끝나는지 */
export function flagsBefore(unitInLevel: number): { standing: number; levelEnds: boolean } {
  const n = Math.min(6, Math.max(1, Math.floor(unitInLevel) || 1))
  return { standing: n - 1, levelEnds: n === 6 }
}
