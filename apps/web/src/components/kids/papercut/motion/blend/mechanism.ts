// apps/web/src/components/kids/papercut/motion/blend/mechanism.ts
import { chain, pitch, trainAngles, TEETH } from '../machine/gears'

export const slots = [513, 999]
export const board = { w: 1536, h: 1024, base: 861 }
export const scale = 1.14
export const axle = 587
const train = chain({ gear: 'gearL', x: -2 * pitch('gearL'), y: 0 },
  [{ gear: 'gearL', deg: 0 }, { gear: 'gearL', deg: 0 }])
export const centers = train.map(p => 756 + p.x * scale)
export function inSocket(at: number, x: number, y: number) {
  return Math.hypot(x * board.w - centers[at], y * board.h - axle) < 154
}

// Six tooth pitches per stroke. A small rebound settles on the original tooth phase.
const tooth = 2 * Math.PI / TEETH.gearL
export function rotations(k: number) {
  const drive = 6 * tooth * (1 - Math.cos(k * Math.PI)) / 2 + .055 * Math.sin(Math.PI * k) ** 2 * Math.sin(k * 3 * Math.PI)
  return trainAngles(train, drive)
}

// The loose wheel leaves its tray, travels above the shafts, seats and settles.
// Its final tooth must match the phase of the missing gear, including the middle one.
export function insertion(at: number, dragged: boolean, x: number, y: number, startScale: number, k: number) {
  const t = Math.min(1, k / .82)
  const s = t * t * (3 - 2 * t)
  const arc = Math.sin(t * Math.PI)
  const seating = Math.sin((k - .82) / .18 * Math.PI) * Number(k > .82)
  const depth = (dragged ? .7 * (1 - s) : arc)
  return {
    x: x + (centers[at] - x) * s,
    y: y + (axle - y) * s - depth * (dragged ? 0 : 84),
    size: startScale + (scale - startScale) * s + (dragged ? 0 : depth * .105) - .043 * seating,
    angle: rotations(0)[at] + (dragged ? 0 : Math.sign(centers[at] - x) * 2 * tooth * s),
    depth,
  }
}
