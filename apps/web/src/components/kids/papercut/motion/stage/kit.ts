// apps/web/src/components/kids/papercut/motion/stage/kit.ts
// 탈것·팝업·전환에 쓰는 그림 — 만드는 법: art-src/game/stage/make_stage.py
import type { Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import atlas from './stage-atlas.json'

export type StageArt = keyof typeof atlas.frames
export type StageKit = { unit: number; sprite: (name: StageArt, ax?: number, ay?: number) => Sprite; used: () => StageArt[] }
export function makeStageKit(PIXI: SceneContext['PIXI'], sheet: Texture): StageKit {
  const tex = {} as Record<StageArt, Texture>, used = new Set<StageArt>()
  for (const [n, f] of Object.entries(atlas.frames) as [StageArt, { x: number; y: number; w: number; h: number }][]) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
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
