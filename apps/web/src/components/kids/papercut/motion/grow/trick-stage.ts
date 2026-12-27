// apps/web/src/components/kids/papercut/motion/grow/trick-stage.ts
// 홈의 재주 무대 — 풀밭에 선 핍, 왼쪽 위의 물건 걸이. 누름과 낱말은 DOM(PipTricks)이 그린다.
import type { Texture } from 'pixi.js'
import { ambientScale } from '../core'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { GEAR_ATLAS, KEEPSAKE_SIZE, looseKeepsake } from './gear'
import type { Keepsake } from './growth'
import { TRICK_ATLAS, trickActor } from './trick-actor'
import type { TrickWord } from './tricks'
import { groundPair, oneSheet } from '../world/ground'

const P = '/kids/papercut', ART = { pip: `${P}/body/body-atlas.webp`, sky: `${P}/weather/sky-bg.webp`, field: `${P}/weather/field.webp`, rail: `${P}/grow/peg-rail.webp` }
export const TRICK_IMAGES = [...Object.values(ART), TRICK_ATLAS, GEAR_ATLAS] as const
/** 걸이의 못(그림 560×120 안) */
const PEG = { x: [86, 215, 344, 473], y: 92 } as const
/** 무대 너비에 대한 걸이의 크기와 자리. DOM 단추도 이 셈을 쓴다 */
export const rack = (w: number) => { const k = Math.min(300, w * 0.44) / 560; return { k, x: w * 0.035, y: w * 0.02, at: (i: number) => ({ x: w * 0.035 + PEG.x[i] * k, y: w * 0.02 + PEG.y * k }), size: 128 * k } }
export type TrickStage = SceneHandle & { play: (w: TrickWord) => Promise<void>; wear: (worn: readonly Keepsake[], rest: readonly Keepsake[]) => void; still: (w: TrickWord | null) => void }

export async function buildTrickStage(ctx: SceneContext, input: { worn: readonly Keepsake[]; rest: readonly Keepsake[]; speaking: () => boolean; hit?: () => void }): Promise<TrickStage> {
  const { PIXI, root, size, reduced } = ctx; await PIXI.Assets.load([...TRICK_IMAGES]); const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  const { sky, field } = groundPair(PIXI, tex(ART.sky), tex(ART.field)), rail = new PIXI.Sprite(tex(ART.rail)), pegs = new PIXI.Container();
  const actor = trickActor(PIXI, { pip: tex(ART.pip), props: tex(TRICK_ATLAS) }, 300, { reduced, hit: input.hit }); root.addChild(sky, field, rail, pegs, actor.view); const flat = oneSheet(ctx, [sky, field])
  let rest: readonly Keepsake[] = input.rest, clock = 0; const swing: { c: { rotation: number }; v: number; a: number }[] = []
  const hang = () => { pegs.removeChildren().forEach(c => c.destroy({ children: true })); swing.length = 0; const r = rack(size().w); rail.visible = rest.length > 0; rail.scale.set(r.k); rail.position.set(r.x, r.y); rest.slice(0, 4).forEach((k, i) => { const o = looseKeepsake(PIXI, tex(GEAR_ATLAS), k, true), pin = new PIXI.Container(), p = r.at(i); o.scale.set(r.size / KEEPSAKE_SIZE[k]); o.y = r.size * 0.42; pin.position.set(p.x, p.y); pin.addChild(o); pegs.addChild(pin); swing.push({ c: pin, v: reduced ? 0 : 1.6 - i * 0.2, a: 0 }) }) }
  const relayout = (w: number, h: number) => {
    const ground = h * 0.86, tall = Math.min(h * 0.62, w * 0.36); actor.view.position.set(w * 0.5, ground); actor.view.scale.set(tall / 300)
    let z = Math.max(w / 1500, h / 900); const y = h * 0.66; if (y - 558 * z > 0) z = y / 558; if (y + 342 * z < h) z = Math.max(z, (h - y) / 342); for (const s of [sky, field]) { s.scale.set(z); s.position.set(w / 2, y) } flat.print(w, h); hang()
  }
  actor.pip.worn.wear(input.worn); const s0 = size(); relayout(s0.w, s0.h)
  return {
    urls: [...TRICK_IMAGES], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(input.speaking(), reduced), particles: 0 }), resize: relayout,
    tick(dt) { clock += dt; actor.tick(dt); for (const [i, s] of swing.entries()) { s.v += (-46 * s.a - 3.2 * s.v) * dt; s.a += s.v * dt; s.c.rotation = s.a + (reduced ? 0 : 0.02 * Math.sin(clock * 1.7 + i)) } },
    play: w => actor.play(w), still: w => actor.still(w),
    destroy() { flat.clear() },
    wear(worn, next) { actor.pip.worn.wear(worn); rest = next; hang() },
  }
}
