// apps/web/src/components/kids/papercut/motion/home/parts.ts
// 먹을 것과 집·정원 무대의 부품. 그림 만드는 법: art-src/game/home/make_home.py
import type { Sprite, Texture } from 'pixi.js'
import type { PartSpec, Sequence } from '../castle/sequence'
import type { SceneContext } from '../PixiStage'
import food from './food-atlas.json'
import home from './home-atlas.json'
import sequences from './home-sequences.json'

export const HOME_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export type FoodWord = 'egg' | 'milk' | 'water' | 'rice'
/** 다섯까지는 저울(market)이 세고, 그 위는 다섯 칸 두 줄 달걀판이 센다 */
export const EGG_COUNTS = { six: 6, seven: 7, eight: 8, nine: 9, ten: 10 } as const
export type NumberWord = keyof typeof EGG_COUNTS
export type HomeWord = 'bed' | 'tree' | 'sleep'
/** 낱말 → 시간표. 우유와 물은 똑같이 움직이고 담긴 것만 다르다 */
export const HOME_PLAY: Readonly<Record<FoodWord | HomeWord, keyof typeof sequences>> = { egg: 'egg', milk: 'drink', water: 'drink', rice: 'rice', bed: 'bed', tree: 'tree', sleep: 'sleep' }
export const HOME_PARTS = {
  vessel: { moves: ['tip', 'pour', 'stand'], uses: ['learn', 'story', 'event'] },
  egg: { moves: ['hop', 'crack', 'fry'], uses: ['learn', 'story', 'event'] },
  tray: { moves: ['take', 'wave'], uses: ['learn', 'story', 'event'] },
  bed: { moves: ['build'], uses: ['learn', 'story', 'growth'] },
  tree: { moves: ['grow'], uses: ['learn', 'story', 'growth'] },
} as const satisfies Record<string, PartSpec>
export const HOME_CATALOG: Record<string, PartSpec> = { ...HOME_PARTS, pip: { moves: ['sip', 'bite', 'cheer', 'lie', 'yawn', 'doze'], uses: ['learn', 'story', 'event'] }, line: { moves: ['say'], uses: ['learn', 'event'] } }

export type FoodArt = keyof typeof food.frames
export type HomeArt = keyof typeof home.frames
export type Cut<N extends string> = (name: N, ax?: number, ay?: number) => Sprite
export const cutter = <N extends string>(PIXI: SceneContext['PIXI'], sheet: Texture, atlas: { scale: number; frames: Record<N, { x: number; y: number; w: number; h: number; pad: number }> }): Cut<N> => (name, ax = 0.5, ay = 0.5) => {
  const f = atlas.frames[name], pad = f.pad * atlas.scale, s = new PIXI.Sprite(new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) }))
  s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h); s.scale.set(1 / atlas.scale); return s
}
export const cutFood = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<FoodArt>(PIXI, sheet, food)
export const cutHome = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<HomeArt>(PIXI, sheet, home)
