// apps/web/src/components/kids/papercut/motion/goods/room.ts
// 선실의 자리 셈 — 어느 굿즈가 어느 선반 칸 · 벽 자리에 있는가. 저장 · 값 · 가진 것은 부모의 일이다(여기는 받은 목록만 안다).
// 남은 수 · 채운 비율 · 빈칸 표시는 없다. 놓지 않은 것은 바구니에 있다가 놓인다. 잃는 일도 없다: 자리가 겹치면 있던 것이 온 것의 자리로 간다.
import type { Group } from '../grow/cast'
import { goodOf, type Outfit } from '../rig/goods'

export const ROOM_W = 1500, ROOM_H = 900
export type SpotId = string
/** 굿즈 → 자리 이름(s<단>-<칸> · w<벽>) */
export type Shelf = Readonly<Record<string, SpotId>>
export type RoomSpot = { id: SpotId; x: number; /** 발이 닿는 높이(벽은 그림의 가운데) */ y: number; wall: boolean; /** 그 칸에 들어가는 가장 큰 키 */ cap: number }
/** 배가 자라면 방이 바뀐다: 널 셋에 두 줄을 더 단 작은 방 → 긴 선반 세 단 → 네 단. 선반은 방 그림에 그려져 있고, 여기 적은 y 가 그 윗면이다. extra 는 방 그림에 없어서 얹는 널 */
export const ROOMS: Readonly<Record<Group, { rows: readonly { y: number; x0: number; x1: number; n: number; cap: number; extra?: true }[]; walls: readonly (readonly [x: number, y: number])[]; hero: number; /** 바구니의 왼쪽 */ basket: number; sun: readonly [x: number, y: number] }>> = {
  1: { rows: [{ y: 188, x0: 126, x1: 498, n: 3, cap: 118 }, { y: 308, x0: 126, x1: 498, n: 3, cap: 104 }, { y: 432, x0: 126, x1: 498, n: 3, cap: 108 }, { y: 344, x0: 580, x1: 1070, n: 4, cap: 130, extra: true }, { y: 508, x0: 580, x1: 1070, n: 4, cap: 142, extra: true }], walls: [[655, 122], [825, 122], [995, 122]], hero: 1275, basket: 130, sun: [1320, 253] },
  2: { rows: [{ y: 236, x0: 388, x1: 1114, n: 6, cap: 130 }, { y: 350, x0: 388, x1: 1114, n: 6, cap: 100 }, { y: 466, x0: 388, x1: 1114, n: 6, cap: 102 }], walls: [[560, 530], [750, 530], [940, 530]], hero: 190, basket: 490, sun: [1272, 321] },
  3: { rows: [{ y: 217, x0: 146, x1: 1354, n: 10, cap: 128 }, { y: 313, x0: 146, x1: 1354, n: 10, cap: 84 }, { y: 407, x0: 330, x1: 1354, n: 9, cap: 84 }, { y: 497, x0: 840, x1: 1354, n: 5, cap: 80 }], walls: [[440, 500], [600, 500], [760, 500]], hero: 190, basket: 490, sun: [750, 90] },
}
export const spotsIn = (tier: Group): readonly RoomSpot[] => { const R = ROOMS[tier]; return [...R.rows.flatMap((r, i) => Array.from({ length: r.n }, (_, c) => ({ id: `s${i}-${c}`, x: r.x0 + ((r.x1 - r.x0) / r.n) * (c + 0.5), y: r.y, wall: false, cap: r.cap }))), ...R.walls.map(([x, y], i) => ({ id: `w${i}`, x, y, wall: true, cap: tier === 1 ? 172 : tier === 2 ? 112 : 150 }))] }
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

// 선실에 놓은 것과 몸에 단 것, 바구니에서 실제로 보이는 앞줄만 기다린다.
export function firstGoods(owned: readonly string[], at: Shelf, tier: Group, worn: Outfit) {
  const room = settle(at, owned, tier, worn)
  const visible = new Set([...Object.keys(room), worn.hat, worn.scarf, ...worn.bag, ...inBasket(owned, room, worn)])
  return { first: owned.filter(id => visible.has(id)), later: owned.filter(id => !visible.has(id)) }
}
