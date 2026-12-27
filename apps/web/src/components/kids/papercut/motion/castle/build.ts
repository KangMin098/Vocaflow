// apps/web/src/components/kids/papercut/motion/castle/build.ts
// 아이가 짓는 성 — 섬의 상징물(설계 §6): 레벨 다섯 = 다섯 부분, 유닛 여섯 = 그 부분의 조각 여섯. 모두 30조각.
// 지은 만큼만 보인다. 남은 수도, 빈 자리도 보여 주지 않는다. 진도를 새로 저장하지 않는다 — 마친 유닛 수에서 다시 그린다.
import type { FrameName } from './parts'

/** 그림 한 장: 이름 · 자리 · 닻 · 앞뒤(z) · 색 · 크기 */
export type Bit = { art: FrameName; x: number; y: number; ax?: number; ay?: number; z: number; tint?: number; sx?: number; lid?: boolean; role?: 'window' | 'flag' | 'lantern' | 'gateL' | 'gateR' }
export type Piece = { id: string; bits: readonly Bit[] }

const C = { x: 1030, y: 566 }
const win = (dx: number, dy: number): Bit => ({ art: 'windowOff', x: C.x + dx, y: C.y + dy, ay: 0.5, z: 6, role: 'window' })
const tower = (side: -1 | 1, i: 0 | 1): Bit => ({ art: 'tower', x: C.x + side * 178, y: C.y - 124 * i, z: 1 + i })
const plank = (n: number): Bit => ({ art: 'plank', x: 554 + n * 67.5, y: 560, ax: 0.43, ay: 0, z: 9, sx: 0.89 })
const pier = (n: number): Bit => ({ art: 'pier', x: 587.75 + n * 67.5, y: 582, ay: 0, z: -2 })
const box = (x: number, tint: number, s: number): Bit[] => [{ art: 'boxBody', x, y: 564, z: 8, tint, sx: s }, { art: 'boxLid', x, y: 564 - 74 * s, z: 8, tint, sx: s, lid: true }]
const lantern = (x: number): Bit => ({ art: 'lanternOff', x, y: 566, z: 7, role: 'lantern' })
const flag = (side: -1 | 1): Bit[] => [{ art: 'pole', x: C.x + side * 178, y: C.y - 360, z: 0 }, { art: 'flag', x: C.x + side * 178 + 3, y: C.y - 426, ax: 0, ay: 0.5, z: 0, role: 'flag' }]
const one = (id: string, ...bits: Bit[]): Piece => ({ id, bits })

/** 레벨 다섯: 문 · 다리 · 안뜰 · 탑 · 잔치 */
export const LEVEL_PARTS = ['gate', 'bridge', 'yard', 'towers', 'party'] as const
export const PIECES: readonly Piece[] = [
  one('wall', { art: 'wall', x: C.x, y: C.y, z: 4 }), one('gate-left', { art: 'gateL', x: C.x - 66, y: C.y, ax: 0, z: 5, role: 'gateL' }), one('gate-right', { art: 'gateR', x: C.x + 66, y: C.y, ax: 1, z: 5, role: 'gateR' }),
  one('lantern-near', lantern(812)), one('step', { art: 'block', x: 120, y: 564, ax: 0.45, z: 7 }), one('lantern-far', lantern(500)),
  one('pier', pier(0)), one('piers', pier(1), pier(2)), ...[0, 1, 2, 3].map(n => one(`plank-${n + 1}`, plank(n))),
  one('tower-left', tower(-1, 0)), one('tower-right', tower(1, 0)), one('window-1', win(-113, -142)), one('window-2', win(113, -142)), one('step-2', { art: 'block', x: 120, y: 502, ax: 0.45, z: 7 }), one('ledge', { art: 'ledge', x: 272, y: 330, ay: 160 / 214, z: 7, sx: 0.84 }),
  one('tower-left-2', tower(-1, 1)), one('tower-right-2', tower(1, 1)), one('window-3', win(-178, -188)), one('window-4', win(178, -188)), one('roof-left', { art: 'roof', x: C.x - 178, y: C.y - 246, z: 3 }), one('roof-right', { art: 'roof', x: C.x + 178, y: C.y - 246, z: 3 }),
  one('flag-left', ...flag(-1)), one('flag-right', ...flag(1)), one('box-gold', ...box(430, 0xf6c445, 0.62)), one('box-red', ...box(210, 0xec4b42, 0.5)), one('box-blue', ...box(290, 0x3d86e8, 0.5)), one('lantern-home', lantern(36)),
]
export const UNITS_PER_LEVEL = 6

/** 마친 유닛 수(0~30) → 지은 조각 */
export function builtPieces(unitsDone: number): readonly Piece[] { return PIECES.slice(0, Math.max(0, Math.min(PIECES.length, Math.floor(unitsDone) || 0))) }
/** 이 유닛을 마치면 레벨이 끝나는가 */
export function completesLevel(unitsDone: number): boolean { return unitsDone > 0 && unitsDone <= PIECES.length && unitsDone % UNITS_PER_LEVEL === 0 }
/** 같은 큰 연출은 하루 한 번만 끝까지, 그 뒤는 1초 판(M4). day 는 YYYY-MM-DD */
export function momentLength(lastFullDay: string | null, day: string): 'full' | 'short' { return lastFullDay === day ? 'short' : 'full' }
