// apps/web/src/lib/play-world/friends/goods.ts
// 63차 빛조각과 굿즈(PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN §3~§5) — 뼈대. PLAY_FRIENDS === '1' 아래의 덧층이다.
//  - 빛조각은 해낸 것에만: 유닛 마침 2 · 복습에서 기억해 냄(하루 한 번) 1 · 친구 책 마침 5 · 승급 통과 10(64차 다시 맞춤: 날마다 복습하면 섬 6 끝에 열린 굿즈의 60~70%, 복습이 없으면 ~30%).
//    읽은 양 · 머문 시간 · 들어온 날에는 주지 않는다(이 파일의 셈에 그런 입력이 없다). 쌓인 것은 줄지 않는다(쓴 것만 뺀다).
//  - 굿즈: 돈 · 뽑기 · 기간 한정 · 겹침 · 잃음 없음. 친구 굿즈는 그 친구가 함께한 뒤에만 가게에 놓인다.
//  - 가게는 한 번에 여섯, 가진 것은 빠진다. 가방에 셋까지. 선실은 선반(섬이 늘면 는다)과 벽.
// 그림: 섬 1 의 48 은 D2 가 앱에 넣은 Codex 굿즈 그림(rig/goods 의 이름 · goodUrl)을 쓴다(64차 4A). 섬 2~6 은 아직 친구 그림 · 자리 그림.
// 저장: 이 기기 · 아이마다(everyen-play-goods:<child>). DB 쓰기 없음.
import type { Roster } from './roster'
import { LEVELS_PER_ISLAND } from './roster'
import { bigUrl, goodUrl, GOODS as D2_GOODS, SPINS, spinUrl, tidy, type Outfit } from '@/components/kids/papercut/motion/rig/goods'
import { bigSpinUrl } from '@/lib/play-world/motion/media-r64'
import { goodsItemArt } from './goods-art'

export const SHARDS = { unit: 2, reviewDay: 1, book: 5, promotion: 10 } as const
/** 해낸 것의 셈(이 밖의 입력은 받지 않는다) */
export type Achievements = { unitsDone: number; reviewDays: number; booksDone: number; promotionsPassed: number }
export function earnedShards(a: Achievements): number {
  const n = (v: number) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
  return n(a.unitsDone) * SHARDS.unit + n(a.reviewDays) * SHARDS.reviewDay + n(a.booksDone) * SHARDS.book + n(a.promotionsPassed) * SHARDS.promotion
}

export type GoodKind = 'sticker' | 'badge' | 'keyring' | 'stand' | 'plush' | 'poster' | 'figure' | 'big-figure' | 'prop'
/** §4.1 값 · 쓰임. 옷 한 벌(40)은 뒤 차례(§7) */
export const GOOD_KINDS: Record<GoodKind, { price: number; use: 'display' | 'bag' | 'wall' | 'wear' }> = {
  sticker: { price: 3, use: 'display' }, badge: { price: 6, use: 'bag' }, keyring: { price: 6, use: 'bag' }, stand: { price: 9, use: 'display' },
  plush: { price: 14, use: 'display' }, poster: { price: 14, use: 'wall' }, figure: { price: 23, use: 'display' }, 'big-figure': { price: 40, use: 'display' }, prop: { price: 9, use: 'bag' },
}
const FRIEND_KINDS: readonly GoodKind[] = ['sticker', 'badge', 'keyring', 'stand', 'plush', 'figure']
const HERO_KINDS: readonly GoodKind[] = ['stand', 'poster', 'figure']
/** 주인공 넷의 첫 모습(Kit · Jun · Mo · Ari) */
export const HERO_IDS = ['kit', 'jun', 'mo', 'ari'] as const
export const PROPS_PER_ISLAND = 4

export type Good = { id: string; kind: GoodKind; price: number; island: number; /** 친구 굿즈면 그 친구의 레벨 */ friendLevel?: number; hero?: string; /** 임시 그림 자리 */ art: string; /** 그림이 온 것: D2 굿즈 이름(달기 · 선실이 이 이름으로 안다) · 크게 · 여덟 장 돌려 보기 */ name?: string; big?: string; spin?: string }
/** 임시 그림: 친구 굿즈는 친구 그림, 그 밖은 자리 그림. Codex 그림이 오면 이 자리를 바꾼다 */
const goodsArt = (id: string, fallback: string) => fallback || `/kids/media/goods/${id}.webp`
/** 섬 1 의 소품 넷 = 착용 소품(Kit 조개 모자 · Mo 은행잎 목도리 · Jun 산잎 장식 · Ari 조개 장식) */
export const ISLAND1_PROPS = ['hat-kit', 'scarf-mo', 'jun-keyring', 'ari-keyring'] as const
/** 섬 2~6 의 소품 넷(64차 4B 소품 그림): 그 섬 지도 · 나침반 · 등불 · 깃발. 섬 1 은 착용 소품 넷 */
export const islandProp = (island: number, i: number): string => [`prop-mapisl${island}`, 'prop-compass', 'prop-lantern', 'prop-flag'][i - 1] ?? ''
const D2_KIND: Partial<Record<GoodKind, string>> = { plush: 'doll', 'big-figure': 'scene' }
/** D2 이름이 그림과 함께 와 있으면 그 그림 · 크게 · 돌려 보기를 단다 */
function withArt(g: Good, name: string | undefined): Good {
  if (!name || !D2_GOODS.includes(name)) return g
  const spin = SPINS.includes(name) ? spinUrl(name) : bigSpinUrl(name)
  return { ...g, name, art: goodUrl(name), big: bigUrl(name), ...(spin ? { spin } : {}) }
}

/** 굿즈 명단(§4.2): 친구 서른 × 여섯 + 섬마다 큰 피규어 둘(섬의 첫 · 끝 친구) + 주인공 넷 × 첫 모습 × 셋 + 섬마다 소품 넷. 섬 1 = 48 */
export function goodsCatalog(roster: Roster): Good[] {
  const out: Good[] = []
  for (const hero of HERO_IDS) for (const kind of HERO_KINDS) out.push(withArt({ id: `hero-${hero}-1-${kind}`, kind, price: GOOD_KINDS[kind].price, island: 1, hero, art: goodsArt(`hero-${hero}-1-${kind}`, '') }, `${hero}-${kind}`))
  for (let island = 1; island <= 6; island++) {
    const friends = roster.friends.filter(f => f.island === island)
    for (const f of friends) for (const kind of FRIEND_KINDS) out.push(withArt({ id: `${f.id}-${kind}`, kind, price: GOOD_KINDS[kind].price, island, friendLevel: f.level, art: f.looks[0].image }, `${f.name.toLowerCase()}-${D2_KIND[kind] ?? kind}`))
    // 큰 피규어 둘: 그림이 온 친구(섬 1 = Pip 조개 배 · Tug 바위 언덕)가 있으면 그 둘, 없으면 섬의 첫 · 끝 친구
    const drawn = friends.filter(f => D2_GOODS.includes(`${f.name.toLowerCase()}-scene`)).slice(0, 2)
    const ends = drawn.length === 2 ? drawn : friends.length ? [...new Set([friends[0], friends[friends.length - 1]])] : []
    ends.forEach((f, i) => out.push(withArt({ id: `island-${island}-big-figure-${i + 1}`, kind: 'big-figure', price: GOOD_KINDS['big-figure'].price, island, friendLevel: f.level, art: f.looks[0].image }, `${f.name.toLowerCase()}-scene`)))
    for (let i = 1; i <= PROPS_PER_ISLAND; i++) out.push(withArt({ id: `island-${island}-prop-${i}`, kind: 'prop', price: GOOD_KINDS.prop.price, island, art: goodsItemArt(islandProp(island, i)) ?? goodsArt(`island-${island}-prop-${i}`, '') }, island === 1 ? ISLAND1_PROPS[i - 1] : undefined))
  }
  return out
}

/** 가게에 놓일 수 있는가: 친구 굿즈는 함께한 친구만, 소품은 닿은 섬까지, 주인공 첫 모습은 처음부터 */
export function onSale(good: Good, joined: readonly number[], levelsDone: number): boolean {
  if (good.friendLevel !== undefined) return joined.includes(good.friendLevel)
  if (good.kind === 'prop') return good.island <= Math.min(6, Math.floor(levelsDone / LEVELS_PER_ISLAND) + 1)
  return true
}
export const SHOP_SIZE = 6
/** 항구 가게의 한 판: 놓일 수 있고 아직 없는 것 가운데 앞의 여섯(명단 순서 — 뽑기 아님) */
export const shopShelf = (catalog: readonly Good[], joined: readonly number[], levelsDone: number, owned: readonly string[]): Good[] =>
  catalog.filter(g => onSale(g, joined, levelsDone) && !owned.includes(g.id)).slice(0, SHOP_SIZE)

export const spentShards = (catalog: readonly Good[], owned: readonly string[]): number => catalog.filter(g => owned.includes(g.id)).reduce((s, g) => s + g.price, 0)
/** 지금 가진 빛조각(번 것 − 쓴 것). 0 아래로 가지 않는다 */
export const heldShards = (earned: number, catalog: readonly Good[], owned: readonly string[]): number => Math.max(0, earned - spentShards(catalog, owned))

// ── 달기 · 진열 ──
export const BAG_SLOTS = 3
export const canBag = (g: Good) => GOOD_KINDS[g.kind].use === 'bag'
export const canDisplay = (g: Good) => GOOD_KINDS[g.kind].use === 'display'
export const canWall = (g: Good) => GOOD_KINDS[g.kind].use === 'wall'
/** 선실 선반 단 수: 배의 세 단계와 같이(섬 1~2 한 단 · 3~4 두 단 · 5~6 세 단) */
export const cabinShelves = (levelsDone: number): number => Math.min(3, Math.floor(Math.min(5, Math.floor(levelsDone / LEVELS_PER_ISLAND)) / 2) + 1)
export const SLOTS_PER_SHELF = 6, WALL_SLOTS = 4
/** 선실 자리 이름: shelf-<단>-<칸> · wall-<칸> */
export function cabinSlots(levelsDone: number): string[] {
  const out: string[] = []
  for (let s = 1; s <= cabinShelves(levelsDone); s++) for (let c = 1; c <= SLOTS_PER_SHELF; c++) out.push(`shelf-${s}-${c}`)
  for (let c = 1; c <= WALL_SLOTS; c++) out.push(`wall-${c}`)
  return out
}

const GOODS = 'everyen-play-goods:'
type Memory = Pick<Storage, 'getItem' | 'setItem'> | null
export type GoodsMemory = { owned: string[]; bag: string[]; cabin: Record<string, string> }
const ids = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s.length <= 80))] : [])
export function readGoods(storage: Memory, childId: string): GoodsMemory {
  try {
    const v = JSON.parse(storage?.getItem(GOODS + childId) ?? '{}') as Record<string, unknown>
    const owned = ids(v.owned), cabin: Record<string, string> = {}
    if (v.cabin && typeof v.cabin === 'object') for (const [slot, id] of Object.entries(v.cabin as Record<string, unknown>)) if (typeof id === 'string' && owned.includes(id) && /^(shelf-\d-\d|wall-\d)$/.test(slot)) cabin[slot] = id
    return { owned, bag: ids(v.bag).filter(id => owned.includes(id)).slice(0, BAG_SLOTS), cabin }
  } catch { return { owned: [], bag: [], cabin: {} } }
}
function writeGoods(storage: Memory, childId: string, m: GoodsMemory): void { try { storage?.setItem(GOODS + childId, JSON.stringify(m)) } catch { /* 저장 거부 */ } }

/** 사기: 가게에 놓인 것 · 아직 없는 것 · 빛조각이 넉넉할 때만 */
export function buy(storage: Memory, childId: string, good: Good, shelf: readonly Good[], earned: number, catalog: readonly Good[]): GoodsMemory | null {
  const m = readGoods(storage, childId)
  if (!shelf.some(g => g.id === good.id) || m.owned.includes(good.id) || heldShards(earned, catalog, m.owned) < good.price) return null
  m.owned = [...m.owned, good.id]
  writeGoods(storage, childId, m)
  return m
}
/** 가방에 달기 · 떼기(셋까지) */
export function toggleBag(storage: Memory, childId: string, good: Good): GoodsMemory {
  const m = readGoods(storage, childId)
  if (!m.owned.includes(good.id) || !canBag(good)) return m
  m.bag = m.bag.includes(good.id) ? m.bag.filter(id => id !== good.id) : m.bag.length < BAG_SLOTS ? [...m.bag, good.id] : m.bag
  writeGoods(storage, childId, m)
  return m
}
/** 선실에 놓기: 선반에는 진열 갈래, 벽에는 벽 갈래. 다른 자리에 있던 같은 것은 옮긴다. id 가 null 이면 자리를 비운다 */
export function place(storage: Memory, childId: string, slot: string, good: Good | null, levelsDone: number): GoodsMemory {
  const m = readGoods(storage, childId)
  if (!cabinSlots(levelsDone).includes(slot)) return m
  if (!good) { delete m.cabin[slot]; writeGoods(storage, childId, m); return m }
  if (!m.owned.includes(good.id) || (slot.startsWith('wall') ? !canWall(good) : !canDisplay(good))) return m
  for (const [s, id] of Object.entries(m.cabin)) if (id === good.id) delete m.cabin[s]
  m.cabin[slot] = good.id
  writeGoods(storage, childId, m)
  return m
}

/** 가방에 단 것 → 주인공이 실제로 다는 차림(rig/goods 의 Outfit): 모자 · 목도리는 몸에, 배지 · 열쇠고리 · 장식은 가방에. 그림 없는 것은 빠진다 */
export function outfitOf(bag: readonly string[], catalog: readonly Good[]): Outfit {
  const names = bag.map(id => catalog.find(g => g.id === id)?.name).filter((n): n is string => !!n)
  return tidy({ hat: names.find(n => n.startsWith('hat-')), scarf: names.find(n => n.startsWith('scarf-')), bag: names.filter(n => !n.startsWith('hat-') && !n.startsWith('scarf-')) })
}

// ── 걷기 셈(§9 「섬 6까지 가면 무엇을 얼마나 갖는가」) ──
export type WalkPlan = { unitsPerLevel: number; daysPerUnit: number; /** 복습에서 기억해 낸 날의 몫(0~1). 날마다 복습을 해낸다면 1 */ reviewShare: number }
export const DEFAULT_WALK: WalkPlan = { unitsPerLevel: 6, daysPerUnit: 5, reviewShare: 1 }
export type WalkResult = { levelsDone: number; earned: number; spent: number; held: number; owned: number; onSaleNotOwned: number; /** 그때까지 가게에 열린(놓일 수 있는) 굿즈의 수 */ unlocked: number; /** owned ÷ unlocked */ ownedShare: number; byKind: Partial<Record<GoodKind, number>> }
/** 레벨 1부터 levelsDone 까지 차례로 마친다(레벨마다 유닛 · 복습 · 책 · 승급). 날이 끝날 때마다 가게 앞 여섯에서 살 수 있는 만큼 산다 */
export function walkTo(levelsDone: number, roster: Roster, plan: WalkPlan = DEFAULT_WALK): WalkResult {
  const catalog = goodsCatalog(roster), owned: string[] = [], joined: number[] = []
  let units = 0, days = 0, books = 0, promotions = 0, reviewCredit = 0
  const earned = () => earnedShards({ unitsDone: units, reviewDays: Math.floor(reviewCredit), booksDone: books, promotionsPassed: promotions })
  const shop = (done: number) => {
    for (;;) {
      const held = earned() - spentShards(catalog, owned), pick = shopShelf(catalog, joined, done, owned).find(g => g.price <= held)
      if (!pick) return
      owned.push(pick.id)
    }
  }
  for (let level = 1; level <= levelsDone; level++) {
    for (let u = 0; u < plan.unitsPerLevel; u++) {
      for (let d = 0; d < plan.daysPerUnit; d++) { days++; if (days > 1) reviewCredit += plan.reviewShare; shop(level - 1) }
      units++
    }
    if (roster.friends.some(f => f.level === level)) { books++; joined.push(level) }
    if (level < 30) promotions++
    shop(level)
  }
  const e = earned(), s = spentShards(catalog, owned), byKind: Partial<Record<GoodKind, number>> = {}
  for (const g of catalog) if (owned.includes(g.id)) byKind[g.kind] = (byKind[g.kind] ?? 0) + 1
  const unlocked = catalog.filter(g => onSale(g, joined, levelsDone)).length
  return { levelsDone, earned: e, spent: s, held: e - s, owned: owned.length, unlocked, ownedShare: unlocked ? owned.length / unlocked : 0, onSaleNotOwned: shopShelf(catalog, joined, levelsDone, owned).length, byKind }
}
