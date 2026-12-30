// apps/web/src/components/kids/papercut/motion/day/lesson-actors.ts
import type { SceneContext } from '../PixiStage'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { artSheet, BODY_SHEET, type Who } from '../grow/cast'
import { react, type Answer } from '../grow/react'
import { rest } from '../grow/stances'
import { pipRig } from '../rig/pip-rig'
import { newHeroesOn } from '../rig/layered-art'
import { sheetArt, sheetBuddy } from '../rig/sheet-buddy'

export type LessonMode = 'listen' | 'talk' | 'read' | 'write'
export type Reaction = { kind: Answer; k: number; variant: number }
const celebrations = [
  ['greet','joy'], ['surprise','wave'], ['curious','greet'], ['wave','joy'],
  ['look-back','wave'], ['greet','wave'], ['surprise','joy'], ['think','greet'],
] as const
export function answerPose({kind, k, variant}: Reaction) {
  if (kind === 'again') return k < .45 ? 'curious' : 'point'
  if (kind === 'helped') return k < .4 ? 'think' : 'greet'
  return celebrations[variant % celebrations.length][k < .38 ? 0 : 1]
}
export function taskPose(mode: LessonMode | undefined, elapsed: number, playing: boolean) {
  if (playing) return 'listen'
  if (mode === 'read') return elapsed % 3.2 > 2.52 ? 'page-turn' : 'read'
  if (mode === 'write') return elapsed < .72 ? 'think' : 'point'
  return mode === 'talk' ? 'talk' : 'front'
}

export async function lessonActors(ctx: SceneContext, me: Who, friend: string | undefined) {
  const { PIXI, root, reduced } = ctx
  const hero = artSheet(me), companion = friend && newHeroesOn() ? sheetArt(friend) : null
  const urls = [BODY_SHEET, ...(hero ? [hero] : [])]
  const [, sheet] = await Promise.all([
    PIXI.Assets.load(urls),
    companion && PIXI.Assets.load(companion.sheet).catch(() => null),
  ])
  const P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get(BODY_SHEET)).sprite, 100, me)
  const box = new PIXI.Container()
  const shade = new PIXI.Graphics().ellipse(0, 0, 24, 4).fill({color:0x2c4a1c,alpha:.2})
  box.addChild(shade, P.view)
  root.addChild(box)
  const pal = companion && sheet ? sheetBuddy(PIXI, companion, sheet, 43, reduced) : null
  if (pal && companion) {
    urls.push(companion.sheet)
    pal.toward(-1)
    pal.view.x = 54
    box.addChild(pal.view)
  }
  const fit = (width: number, height: number) => {
    box.scale.set(Math.min(height * .72 / 100, width / (pal ? 152 : 112)))
    box.position.set(width * (pal ? .36 : .5), height * .95)
  }
  const draw = (dt: number, t: number, a: Reaction | null, mode?: LessonMode, playing = false) => {
    const offset = a ? react(P, a.kind, a.k, t, reduced) : { ...rest(P, t, reduced), sx: 1, sy: 1 }
    if (a || mode || playing) P.act(a ? answerPose(reduced ? {...a, k:.65} : a) : taskPose(mode, reduced ? 1 : t, playing))
    if (!a && mode === 'talk' && !playing) { P.turn(.72); P.eyes(true, 4, 3) }
    const k = 100 / BODY_RIG.height
    P.view.position.set(offset.x * k, offset.y * k)
    P.view.scale.set(k * offset.sx, k * offset.sy)
    shade.scale.set(1 - .3 * Math.min(1, Math.max(0, -offset.y / 300)))
    if (pal) {
      const u = a ? reduced ? .55 : a.k : 0
      pal.act(!a ? 'rest' : a.kind === 'right' ? (a.variant % 2 ? 'hello' : 'joy') : a.kind === 'again' && u < .45 ? 'wow' : 'hello', u)
      pal.view.y = !reduced && a?.kind === 'right' ? -8 * Math.sin(Math.PI * u) : 0
      pal.tick(reduced ? 0 : dt)
    }
  }
  return { urls, fit, draw }
}
