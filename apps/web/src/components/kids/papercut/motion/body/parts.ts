// apps/web/src/components/kids/papercut/motion/body/parts.ts
// 몸 무대의 부품 — 핍 조각과 소품이 한 장(body-atlas). 그림 만드는 법: art-src/game/body/make_body.py
import type { Sprite, Texture } from 'pixi.js'
import type { PartSpec } from '../castle/sequence'
import type { SceneContext } from '../PixiStage'
import type { RigData } from '../rig/pip-rig'
import atlas from './body-atlas.json'

export const BODY_RIG = atlas.rig as unknown as RigData
export type BodyArt = keyof typeof atlas.frames
export const BODY_PARTS = {
  lens: { moves: ['come', 'dock'], uses: ['learn', 'event', 'story'] },
  body: { moves: ['act'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const BODY_CATALOG: Record<string, PartSpec> = { ...BODY_PARTS, line: { moves: ['say'], uses: ['learn', 'event'] } }
export type BodyKit = { sprite: (name: string, ax?: number, ay?: number) => Sprite; used: () => string[] }
export function makeBodyKit(PIXI: SceneContext['PIXI'], sheet: Texture): BodyKit {
  const tex: Record<string, Texture> = {}, used = new Set<string>(), frames = atlas.frames as Record<string, { x: number; y: number; w: number; h: number; pad: number }>
  for (const [n, f] of Object.entries(frames)) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
  return {
    used: () => [...used],
    sprite(name, ax = 0.5, ay = 0.5) {
      used.add(name)
      const f = frames[name], s = new PIXI.Sprite(tex[name]), pad = f.pad * atlas.scale
      s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h); s.scale.set(1 / atlas.scale)
      return s
    },
  }
}
