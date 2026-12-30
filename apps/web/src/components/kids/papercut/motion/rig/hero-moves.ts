// apps/web/src/components/kids/papercut/motion/rig/hero-moves.ts
import type { Texture } from 'pixi.js'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { artSheet, BODY_SHEET, selfAt, type Who, type Group } from '../grow/cast'
import { rest, step } from '../grow/stances'
import { buildPlace } from '../world/place'
import { homePlace } from '../world/anime'
import { pipRig } from './pip-rig'
import { fx, fxUrl, type FxName } from './fx'

const sequence = [
  [1.5, 'walk'], [1.6, 'prepare'], [2.36, 'run'], [2.46, 'prepare'], [3.1, 'air'],
  [3.18, 'land'], [3.29, 'land-up'], [3.39, 'prepare'], [3.66, 'front'], [4.5, 'look-back'], [4.6, 'prepare'],
  [5.42, 'surprise'], [6.6, 'think'], [7.38, 'carry'], [8.62, 'read'], [9.32, 'page-turn'],
  [10.55, 'read'], [12, 'sleepy'],
] as const
export function heroBeat(t: number) {
  const pose = sequence.find(([end]) => t < end)?.[1] ?? 'sleepy'
  const span = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)))
  const u = span(2.46, 3.1)
  return { pose, x: 136 + 240 * span(0, 1.5) + 473 * span(1.6, 2.36) + 88 * u, lift: 4 * u * (1 - u) * 134 }
}
const accents: [FxName, number, number, number, number][] = [
  ['breeze', 0, 330, 405, 300], ['foot-dust', 1.6, 343, 654, 210],
  ['ripple', 3.07, 937, 656, 245], ['foot-dust', 3.1, 937, 651, 202],
  ['spark-small', 4.6, 1085, 378, 160], ['word-bubble', 5.5, 764, 334, 136],
  ['spark-small', 8.94, 867, 508, 96],
]
export async function buildHeroMoves(ctx: SceneContext, who: Who, tier: Group): Promise<SceneHandle> {
  const { PIXI, reduced } = ctx, actor = selfAt(who, tier)
  const urls = [BODY_SHEET, ...[artSheet(actor)].filter((x): x is string => !!x), ...new Set(reduced ? [] : accents.map(([name]) => fxUrl(name)))]
  await PIXI.Assets.load(urls)
  const scene = await buildPlace(ctx, homePlace(tier), true)
  const deck = new PIXI.Container()
  deck.scale.set(1.6)
  scene.on.addChild(deck)
  const kit = makeBodyKit(PIXI, PIXI.Assets.get<Texture>(BODY_SHEET))
  const h = 245 + tier * 19, k = h / BODY_RIG.height, P = pipRig(PIXI, BODY_RIG, kit.sprite, h, actor)
  const shade = new PIXI.Graphics().ellipse(0, 0, h * 0.25, h * 0.036).fill({ color: 0x633726, alpha: 0.18 })
  deck.addChild(shade, P.view)
  const effects = accents.map(([name, start, x, y, size]) => {
    const f = fx(PIXI, name, size)
    f.view.position.set(x, y)
    deck.addChild(f.view)
    return (t: number) => f.show(t >= start && t < start + 1 ? t - start : -1)
  })
  return { urls: [...urls, ...scene.urls], resize: scene.resize, destroy: scene.destroy,
    tick(_, now) {
      const t = reduced ? 0 : now, { pose, x, lift } = heroBeat(t)
      scene.tick(t, reduced ? 0 : 1)
      if (!reduced && (pose === 'walk' || pose === 'run')) step(P, (t * (pose === 'run' ? 14 : 8)) % 8, pose === 'run')
      else { rest(P, t, reduced); P.act(reduced ? 'front' : pose) }
      P.view.scale.set(k)
      P.view.position.set(reduced ? 640 : x, 650 - lift)
      shade.position.set(P.view.x, 650)
      shade.alpha = 1 - lift / 190
      effects.forEach(show => show(reduced ? -1 : t))
    },
  }
}
