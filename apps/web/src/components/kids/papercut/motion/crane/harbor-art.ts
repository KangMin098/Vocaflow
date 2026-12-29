// apps/web/src/components/kids/papercut/motion/crane/harbor-art.ts
import type { Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'

// 원화 안에서 각 조각을 독립 텍스처로 참조한다. 기준은 1536×1024.
const cuts = {
  red: [1, 58, 18, 420, 456], blue: [1, 555, 18, 420, 456], gold: [1, 1052, 18, 420, 456],
  hull: [1, 60, 569, 845, 410], hook: [1, 980, 582, 260, 375], line: [1, 1371, 588, 48, 335],
  head: [2, 16, 4, 814, 610], body: [2, 839, 36, 540, 576],
  eyeNear: [2, 410, 403, 56, 54], eyeFar: [2, 607, 352, 44, 52],
  paper: [2, 472, 353, 111, 59], laugh: [2, 506, 412, 98, 80],
  upper: [2, 28, 675, 202, 260], lower: [2, 232, 665, 244, 305],
  palm: [2, 484, 698, 209, 222],
  console: [2, 693, 674, 391, 306], lever: [2, 1086, 631, 130, 353],
  jib: [3, 68, 64, 1392, 920],
} as const

export type Part = keyof typeof cuts
export function harborArt(PIXI: SceneContext['PIXI'], sheets: Texture[]) {
  const cache = new Map<Part, Texture>()
  return (name: Part, ax = .5, ay = .5) => {
    let texture = cache.get(name)
    if (!texture) {
      const [sheet, x, y, w, h] = cuts[name]
      texture = new PIXI.Texture({ source: sheets[sheet].source, frame: new PIXI.Rectangle(x, y, w, h) })
      cache.set(name, texture)
    }
    const s = new PIXI.Sprite(texture)
    s.anchor.set(ax, ay)
    return s
  }
}
export type Art = ReturnType<typeof harborArt>
