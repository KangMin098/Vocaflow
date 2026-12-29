// apps/web/src/components/kids/papercut/motion/goods/room.ts
// 선실의 자리 셈 — 어느 굿즈가 어느 선반 칸 · 벽 자리에 있는가. 저장 · 값 · 가진 것은 부모의 일이다(여기는 받은 목록만 안다).
// 남은 수 · 채운 비율 · 빈칸 표시는 없다. 놓지 않은 것은 바구니에 있다가 놓인다. 잃는 일도 없다: 자리가 겹치면 있던 것이 온 것의 자리로 간다.
import type { Group } from '../grow/cast'
import { goodOf, type Outfit } from '../rig/goods'

export const ROOM_W = 1500, ROOM_H = 900
export type SpotId = string
/** 굿즈 → 자리 이름(s<단>-<칸> · w<벽>) */
export type Shelf = Readonly<Record<string, SpotId>>
export type RoomSpot = { id: SpotId; x: number; /** 발이 닿는 높이(벽은 그림의 가운데) */ y: number; wall: boolean }
/** 배가 자라면 선반이 는다: 두 단 여섯 칸 → 세 단 여섯 칸 → 세 단 일곱 칸 */
export const SHELVES: Readonly<Record<Group, { ys: readonly number[]; cols: number; x0: number; x1: number }>> = { 1: { ys: [378, 560], cols: 6, x0: 540, x1: 1380 }, 2: { ys: [340, 494, 648], cols: 6, x0: 540, x1: 1380 }, 3: { ys: [340, 494, 648], cols: 7, x0: 512, x1: 1462 } }
export function spotsIn(tier: Group): readonly RoomSpot[] {
  const S = SHELVES[tier], step = (S.x1 - S.x0) / S.cols, wall = [0, 1, 2].map(i => ({ id: `w${i}`, x: 660 + i * 300, y: 118, wall: true }))
  return [...S.ys.flatMap((y, r) => Array.from({ length: S.cols }, (_, c) => ({ id: `s${r}-${c}`, x: S.x0 + step * (c + 0.5), y, wall: false }))), ...wall]
}
export const fits = (id: string, s: RoomSpot): boolean => (goodOf(id)?.kind === 'poster') === s.wall
/** 가진 것과 지금의 선반에 맞게 고른다: 모르는 것 · 없어진 자리 · 겹친 자리는 바구니로 돌아간다. 몸에 단 것도 선반에서 빠진다 */
export function settle(at: Shelf, owned: readonly string[], tier: Group, worn: Outfit = { bag: [] }): Shelf {
  const spots = new Map(spotsIn(tier).map(s => [s.id, s])), used = new Set<string>(), on = new Set([worn.hat, worn.scarf, ...worn.bag]), out: Record<string, SpotId> = {}
  for (const [g, s] of Object.entries(at)) { const p = spots.get(s); if (!p || used.has(s) || !owned.includes(g) || on.has(g) || !fits(g, p)) continue; used.add(s); out[g] = s }
  return out
}
/** 가장 가까운 놓을 자리. 멀면 null(바구니로) */
export function nearestSpot(id: string, x: number, y: number, tier: Group, reach = 150): RoomSpot | null {
  let best: RoomSpot | null = null, d = reach; for (const s of spotsIn(tier)) { if (!fits(id, s)) continue; const v = Math.hypot(s.x - x, (s.wall ? s.y : s.y - 60) - y); if (v < d) { d = v; best = s } } return best
}
/** 놓기. 이미 있던 것은 온 것의 옛 자리로(옛 자리가 없으면 바구니로) 간다. spot 이 null 이면 바구니로 */
export function put(at: Shelf, id: string, spot: SpotId | null): Shelf {
  const { [id]: from, ...rest } = at as Record<string, SpotId>; if (!spot) return rest; const there = Object.keys(rest).find(g => rest[g] === spot), out: Record<string, SpotId> = { ...rest }; if (there) { delete out[there]; if (from) out[there] = from } return { ...out, [id]: spot }
}
/** 바구니에 보이는 것: 놓지도 달지도 않은 것 가운데 앞의 몇 */
export const inBasket = (owned: readonly string[], at: Shelf, worn: Outfit, most = 8): string[] => { const on = new Set([worn.hat, worn.scarf, ...worn.bag]); return owned.filter(g => goodOf(g) && !at[g] && !on.has(g)).slice(0, most) }
/** 돌려 보기: 돌린 각(라디안) → 여덟 장 가운데 몇째 */
export const faceOf = (angle: number): number => ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8
