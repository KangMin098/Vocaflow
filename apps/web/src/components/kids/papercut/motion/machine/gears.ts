// apps/web/src/components/kids/papercut/motion/machine/gears.ts
// 톱니 맞물림 — 이 수로만 정한다. 하나를 돌리면 나머지는 이에 밀려 돈다(따로 돌리는 톱니가 없다).
import atlas from './machine-atlas.json'

/** 물림 반지름 = 이 수 × MODULE / 2 (그림도 같은 값으로 오렸다) */
export const MODULE: number = atlas.module
export type GearName = 'gearL' | 'gearM' | 'gearS'
export const TEETH: Record<GearName, number> = { gearL: 20, gearM: 13, gearS: 8 }
export const pitch = (g: GearName): number => (TEETH[g] * MODULE) / 2

export type Placed = { gear: GearName; x: number; y: number }
/** 첫 톱니 자리와 다음 톱니들의 방향(도)만 주면, 딱 맞물리는 자리에 놓는다 */
export function chain(start: Placed, next: readonly { gear: GearName; deg: number }[]): Placed[] {
  const out = [start]
  for (const n of next) {
    const p = out[out.length - 1], d = pitch(p.gear) + pitch(n.gear), a = (n.deg * Math.PI) / 180
    out.push({ gear: n.gear, x: p.x + d * Math.cos(a), y: p.y + d * Math.sin(a) })
  }
  return out
}
/** 앞 톱니가 a 만큼 돈 때 맞물린 톱니의 각: 닿는 자리에서 한쪽은 이, 한쪽은 골 */
export function meshed(from: Placed, a: number, to: Placed): number {
  const T = 2 * Math.PI, phi = Math.atan2(to.y - from.y, to.x - from.x), u = ((phi - a) * TEETH[from.gear]) / T
  return phi + Math.PI - ((0.5 - u) * T) / TEETH[to.gear]
}
/** 첫 톱니의 각 → 모든 톱니의 각 */
export function trainAngles(train: readonly Placed[], drive: number): number[] {
  const out = [drive]
  for (let i = 1; i < train.length; i++) out.push(meshed(train[i - 1], out[i - 1], train[i]))
  return out
}
/** 톱니가 a 만큼 돌 때 이가 지나간 길이(띠·줄이 움직이는 거리) */
export const travel = (gear: GearName, a: number): number => a * pitch(gear)
