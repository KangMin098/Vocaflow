// apps/web/src/components/kids/papercut/motion/world/anime.ts
// 새 그림(애니의 결)으로 설 때인가 — 지금 주인공이 새 그림을 입었으면 뒤도 새 그림이다. 종이 아이는 종이 세계에, 새 아이는 새 세계에 선다(둘을 섞지 않는다).
import { leadNow } from '../grow/growth'
import type { Group, Who } from '../grow/cast'
import { layeredOf } from '../rig/layered-art'
import { isPosed } from '../rig/pose-body'
import data from './places.json'

export const animeNow = (who: Who = leadNow()): boolean => { const a = layeredOf(who); return !!a && isPosed(a) }
export type PlaceName = keyof typeof data
type Cut = readonly [number, number]
/** 겹마다 [원래 그림에서의 위쪽, 높이]. 그림의 판은 2048×1280 */
export const PLACES = data as unknown as Record<PlaceName, { back: Cut; mid: Cut; front: Cut }>
export const PLACE_W = 2048, PLACE_H = 1280
export const placeUrls = (n: PlaceName): readonly [string, string, string] => (['back', 'mid', 'front'] as const).map(k => `/kids/papercut/anime/bg/${n}-${k}.webp`) as unknown as readonly [string, string, string]
export const homePlace = (tier: Group): PlaceName => `ship${tier}` as PlaceName
export const islandPlace = (n: number): PlaceName => `isl${Math.min(6, Math.max(1, Math.round(n)))}` as PlaceName
export const lightPlace = (n: number): PlaceName => `lh${Math.min(6, Math.max(1, Math.round(n)))}` as PlaceName
/** 마친 레벨의 수 → 그 레벨이 있는 섬 */
export const islandOfLevel = (levels: number): number => Math.min(6, Math.max(1, Math.ceil(levels / 5)))
/** 놀이의 새 뒤(칸의 자리는 옛 그림과 같다). 새 주인공이 아니면 옛 그림 */
export const playBack = (name: 'valley' | 'post' | 'theatre', old: string): string => (animeNow() ? `/kids/papercut/anime/play/${name}.webp` : old)
/** 배경을 스타일 표가 까는 놀이용 */
export const newBack = (name: 'valley' | 'theatre'): { backgroundImage: string } | undefined => (animeNow() ? { backgroundImage: `url(/kids/papercut/anime/play/${name}.webp)` } : undefined)
export const BUSH_ART = '/kids/papercut/anime/bg/bush.webp'
/** 해와 등대 불의 자리(판의 화소). 거기서만 빛이 숨 쉰다 */
export const GLOWS: Partial<Record<PlaceName, readonly { x: number; y: number; r: number; lamp?: boolean }[]>> = {
  ship2: [{ x: 266, y: 205, r: 300 }], harbor: [{ x: 213, y: 360, r: 300 }], isl1: [{ x: 221, y: 278, r: 300 }], isl5: [{ x: 296, y: 716, r: 170 }, { x: 1794, y: 850, r: 150 }], isl6: [{ x: 1557, y: 600, r: 180 }],
  lh1: [{ x: 1560, y: 236, r: 230, lamp: true }], lh2: [{ x: 217, y: 274, r: 280 }, { x: 1581, y: 150, r: 230, lamp: true }], lh3: [{ x: 1589, y: 200, r: 230, lamp: true }], lh4: [{ x: 217, y: 278, r: 280 }, { x: 1589, y: 262, r: 230, lamp: true }], lh5: [{ x: 1503, y: 172, r: 250, lamp: true }], lh6: [{ x: 1622, y: 123, r: 280, lamp: true }],
}
/** 섬을 마친 날 그 섬이 건네는 작은 것 */
export const TOKENS = ['conch', 'blocktower', 'xylophone', 'windmill', 'station', 'papercastle'] as const
export const tokenUrl = (island: number): string => `/kids/papercut/anime/item/item-${TOKENS[Math.min(6, Math.max(1, island)) - 1]}.webp`
