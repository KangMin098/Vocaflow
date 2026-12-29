// apps/web/src/components/kids/papercut/motion/animals/parts.ts
// 동물 무대의 부품 — 소품 그림은 한 장(animals-atlas). 그림 만드는 법: art-src/game/animals/make_animals.py
import type { Sprite, Texture } from 'pixi.js'
import type { PartSpec } from '../castle/sequence'
import type { SceneContext } from '../PixiStage'
import atlas from './animals-atlas.json'

export type AnimalsArt = keyof typeof atlas.frames
export const ANIMALS_PARTS = {
  home: { moves: ['stir'], uses: ['learn', 'story', 'event'] },
  animal: { moves: ['come', 'act'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const ANIMALS_CATALOG: Record<string, PartSpec> = {
  ...ANIMALS_PARTS,
  pip: { moves: ['look', 'cheer'], uses: ['learn', 'story', 'event'] },
  line: { moves: ['say'], uses: ['learn', 'event'] },
}
export type AnimalsKit = { unit: number; sprite: (name: AnimalsArt, ax?: number, ay?: number) => Sprite; used: () => AnimalsArt[] }
export function makeAnimalsKit(PIXI: SceneContext['PIXI'], sheet: Texture): AnimalsKit {
  const tex = {} as Record<AnimalsArt, Texture>, used = new Set<AnimalsArt>()
  for (const [n, f] of Object.entries(atlas.frames) as [AnimalsArt, { x: number; y: number; w: number; h: number }][]) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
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
