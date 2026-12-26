// apps/web/src/components/kids/papercut/motion/machine/parts.ts
// 기계 부품 — 그림은 한 장(machine-atlas)에서 오리고, 동작은 이름으로 부른다. 그림 만드는 법: art-src/game/machine/make_machine.py
import type { Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import type { PartSpec } from '../castle/sequence'
import atlas from './machine-atlas.json'

export type MachineArt = keyof typeof atlas.frames
/** 할 수 있는 동작과 쓰는 자리(설계 §0-4 — 셋 이상). 하나를 배우기·이벤트(아이템)·전환에 나눠 쓴다 */
export const MACHINE_PARTS = {
  'machine.lever': { moves: ['rest', 'pull'], uses: ['learn', 'event', 'story'] },
  'machine.gears': { moves: ['rest', 'turn'], uses: ['learn', 'event', 'transition'] },
  'machine.lamp': { moves: ['rest', 'light'], uses: ['learn', 'event', 'story'] },
  'machine.pipe': { moves: ['rest', 'puff'], uses: ['learn', 'event', 'story'] },
  'machine.belt': { moves: ['rest', 'carry'], uses: ['learn', 'event', 'story'] },
  'machine.crane': { moves: ['rest', 'lift', 'lower'], uses: ['learn', 'story', 'growth'] },
} as const satisfies Record<string, PartSpec>
export const MACHINE_CATALOG: Record<string, PartSpec> = {
  ...MACHINE_PARTS,
  item: { moves: ['show'], uses: ['event'] },
  pip: { moves: ['push', 'cheer', 'look'], uses: ['learn', 'story', 'event'] },
  line: { moves: ['say'], uses: ['learn', 'event'] },
}
export type MachineKit = { sprite: (name: MachineArt, ax?: number, ay?: number) => Sprite; unit: number; used: () => MachineArt[]; tex: Record<MachineArt, Texture> }
export function makeMachineKit(PIXI: SceneContext['PIXI'], sheet: Texture): MachineKit {
  const tex = {} as Record<MachineArt, Texture>, used = new Set<MachineArt>()
  for (const [n, f] of Object.entries(atlas.frames) as [MachineArt, { x: number; y: number; w: number; h: number }][]) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
  return {
    tex, unit: 1 / atlas.scale, used: () => [...used],
    /** ax·ay 는 여백을 뺀 그림 기준 0~1. 크기는 장면 단위 */
    sprite(name, ax = 0.5, ay = 0.5) {
      used.add(name)
      const f = atlas.frames[name], s = new PIXI.Sprite(tex[name]), pad = f.pad * atlas.scale
      s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h); s.scale.set(1 / atlas.scale)
      return s
    },
  }
}
