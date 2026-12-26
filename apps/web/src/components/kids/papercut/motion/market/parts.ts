// apps/web/src/components/kids/papercut/motion/market/parts.ts
// 가게와 부엌 부품(소재 ⑦) — 그림은 한 장(market-atlas)에서 오린다. 그림 만드는 법: art-src/game/market/make_market.py
import type { Sprite, Texture } from 'pixi.js'
import type { PartSpec } from '../castle/sequence'
import type { SceneContext } from '../PixiStage'
import atlas from './market-atlas.json'

export type MarketArt = keyof typeof atlas.frames
export const MARKET_PARTS = {
  'oven.tray': { moves: ['in'], uses: ['learn', 'event', 'story'] },
  'oven.door': { moves: ['close', 'open'], uses: ['learn', 'event', 'story'] },
  'oven.fire': { moves: ['bake'], uses: ['learn', 'event', 'story'] },
  'scale.pan': { moves: ['take'], uses: ['learn', 'story', 'event'] },
  basket: { moves: ['receive'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const MARKET_CATALOG: Record<string, PartSpec> = {
  ...MARKET_PARTS,
  item: { moves: ['show', 'into', 'give'], uses: ['learn', 'event'] },
  guest: { moves: ['hop'], uses: ['learn', 'event', 'story'] },
  pip: { moves: ['push', 'cheer', 'look', 'carry'], uses: ['learn', 'story', 'event'] },
  line: { moves: ['say'], uses: ['learn', 'event'] },
}
export type MarketKit = { unit: number; sprite: (name: MarketArt, ax?: number, ay?: number) => Sprite; used: () => MarketArt[] }
export function makeMarketKit(PIXI: SceneContext['PIXI'], sheet: Texture): MarketKit {
  const tex = {} as Record<MarketArt, Texture>, used = new Set<MarketArt>()
  for (const [n, f] of Object.entries(atlas.frames) as [MarketArt, { x: number; y: number; w: number; h: number }][]) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
  return {
    unit: 1 / atlas.scale, used: () => [...used],
    sprite(name, ax = 0.5, ay = 0.5) {
      used.add(name)
      const f = atlas.frames[name], s = new PIXI.Sprite(tex[name]), pad = f.pad * atlas.scale
      s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h); s.scale.set(1 / atlas.scale)
      return s
    },
  }
}
