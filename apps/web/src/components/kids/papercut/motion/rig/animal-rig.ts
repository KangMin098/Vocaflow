// apps/web/src/components/kids/papercut/motion/rig/animal-rig.ts
// Accepted separated parts use the same joint renderer as Pip and island friends.
import type { Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { buildJoints, type RigData } from './joints'
import animals from './animals.json'

export type ReviewedAnimal = keyof typeof animals
type AnimalData = RigData & { middle: number; width: number; frames: Record<string, { x: number; y: number; w: number; h: number }> }
export const ANIMAL_RIGS = animals as unknown as Record<ReviewedAnimal, AnimalData>
export const animalArt = (name: ReviewedAnimal) => `/kids/papercut/animals/${name}-rig.webp`

export function animalRig(PIXI: SceneContext['PIXI'], name: ReviewedAnimal, sheet: Texture, extent: number) {
  const data = ANIMAL_RIGS[name]
  const made = buildJoints(PIXI, data, n => {
    const f = data.frames[n]
    const sprite = new PIXI.Sprite(new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) }))
    sprite.anchor.set(0.5)
    return sprite
  }, data.middle)
  const scale = extent / Math.max(data.width, data.height)
  made.root.scale.set(scale)
  return { view: made.root, height: data.height * scale }
}
