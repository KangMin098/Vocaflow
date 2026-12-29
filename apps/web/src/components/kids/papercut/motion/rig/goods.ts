// apps/web/src/components/kids/papercut/motion/rig/goods.ts
// 굿즈의 이름과 차림 — 이름 하나가 그림 하나다(<친구>-<갈래> · hat-<이름> · scarf-<이름>). 값 · 가진 것 · 빛조각은 모른다(부모의 일).
// 차림(Outfit)은 온 앱에 하나다. 정하면 어느 화면의 주인공이든 곧바로 그대로 단다(rig/pose-body.ts 가 얹는다).
import type { PoseArt } from './pose-body'
import list from './goods-list.json'
import data from './wear.json'

export const GOOD_KINDS = ['sticker', 'badge', 'keyring', 'stand', 'doll', 'poster', 'figure', 'scene', 'hat', 'scarf'] as const
export type GoodKind = (typeof GOOD_KINDS)[number]
export type Good = { id: string; kind: GoodKind; /** 친구의 굿즈면 그 친구 */ friend?: string }
export function goodOf(id: string): Good | null { const [a, b] = id.split('-'); if (a === 'hat' || a === 'scarf') return b ? { id, kind: a } : null; return (GOOD_KINDS as readonly string[]).includes(b) ? { id, kind: b as GoodKind, friend: a } : null }
export const goodUrl = (id: string): string => `/kids/papercut/anime/goods/${id}.webp`
/** 그림이 와 있는 굿즈와, 여덟 장으로 돌아가는 것(goods/pack-goods.py 가 적는다) */
export const GOODS: readonly string[] = list.have
export const SPINS: readonly string[] = list.spins
/** 앞으로 나올 때만 올리는 큰 그림 */
export const bigUrl = (id: string): string => `/kids/papercut/anime/goods/${id}-big.webp`
/** 돌려 보는 여덟 장(가로로 이은 한 장). 없는 것은 한 장을 좁혔다 펴서 돈다 */
export const spinUrl = (id: string): string => `/kids/papercut/anime/goods/${id}-spin.webp`
export const MAX_BAG = 3
export type Outfit = { hat?: string; scarf?: string; bag: readonly string[] }
/** 달 수 있는 것만 남긴다: 모자 하나 · 목도리 하나 · 가방에 배지와 열쇠고리 셋까지 */
export function tidy(o: Partial<Outfit> | null | undefined): Outfit {
  const k = (id?: string) => (id ? goodOf(id)?.kind : undefined); return { ...(k(o?.hat) === 'hat' ? { hat: o!.hat } : {}), ...(k(o?.scarf) === 'scarf' ? { scarf: o!.scarf } : {}), bag: [...new Set(o?.bag ?? [])].filter(id => k(id) === 'badge' || k(id) === 'keyring').slice(0, MAX_BAG) }
}
/** 하나를 달거나 뗀다. 가방이 찼으면 가장 먼저 단 것이 빠진다 */
export function toggleWear(o: Outfit, id: string): Outfit {
  const g = goodOf(id); if (!g) return o; if (g.kind === 'hat' || g.kind === 'scarf') return tidy({ ...o, [g.kind]: o[g.kind] === id ? undefined : id })
  if (g.kind !== 'badge' && g.kind !== 'keyring') return o; return tidy({ ...o, bag: o.bag.includes(id) ? o.bag.filter(b => b !== id) : [...o.bag, id].slice(-MAX_BAG) })
}
let now: Outfit = { bag: [] }; const eyes = new Set<() => void>()
export const outfitNow = (): Outfit => now
export function setOutfit(o: Partial<Outfit> | null): void { const n = tidy(o); if (JSON.stringify(n) === JSON.stringify(now)) return; now = n; for (const f of eyes) f() }
export const watchOutfit = (f: () => void): (() => void) => { eyes.add(f); return () => { eyes.delete(f) } }

/** 자세마다의 기준점(판의 화소): 머리 x y · 목 x y · 얼굴 기울기 · 가방 x y · 기울기 · 보임 */
export type Spots = Readonly<Record<string, readonly number[]>>
export const spotsOf = (art: PoseArt): Spots | null => { const k = art.sheet.match(/\/hero\/([a-z]+-\d)\.webp/)?.[1]; return (k && (data as unknown as Record<string, Spots>)[k]) || null }
/** 가방에 단 셋이 서로 가리지 않게 벌린 자리(머리 자의 몫) */
export const BAG_AT = [[-0.042, -0.01], [0.046, 0.0], [0.004, 0.06]] as const
