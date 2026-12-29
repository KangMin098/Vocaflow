// apps/web/src/lib/play-world/friends/goods-art.ts
// 64차 4B — 선실 세 단계 · 항구 가게 배경과 소품 51(D3 · art-src/game/anime-world)을 개발 Storage(book-reader-assets/play-motion/v1/goods-room)에서 읽는다.
// 그림은 저장소 public 에 없다 — 목록(goods-art.json)만 둔다. PLAY_FRIENDS 화면(FriendGoodsCorner)에서만 쓴다. 목록에 없으면 null(지금 그대로 단색 바탕).
import raw from './goods-art.json'
import { cabinShelves } from './goods'

type Manifest = { bucket: string; prefix: string; rooms: Record<string, string>; items: Record<string, string>; objects: Record<string, number> }
const M = raw as Manifest
export const GOODS_ART_BASE = `https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/${M.bucket}/${M.prefix}`
const url = (key: string | undefined): string | null => (key && key in M.objects ? `${GOODS_ART_BASE}/${key}` : null)

/** 선실 배경 — 선반 수(1~3)와 같은 단계 */
export const cabinArt = (levelsDone: number): string | null => url(M.rooms[`cabin${cabinShelves(levelsDone)}`])
/** 항구 가게 배경 */
export const shopArt = (): string | null => url(M.rooms.shop)
/** 소품 하나(deco-clock · prop-mapisl1 · item-windmill …) */
export const goodsItemArt = (name: string): string | null => url(M.items[name])
/** 올린 소품 이름 전부 */
export const GOODS_ITEMS: readonly string[] = Object.keys(M.items)
