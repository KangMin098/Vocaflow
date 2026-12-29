// apps/web/src/components/kids/papercut/motion/state/size-scene.ts
// 크기 낱말 — 그림도 색도 같고 크기만 다른 세 쌍. 이름을 듣고 나면 핍이 그만큼 커지거나 작아지고, 쌍마다 그 크기인 쪽이 뛰고 다른 쪽은 물러난다.
import { indoorUrl, inked } from '../world/ground'
import type { Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type Step } from '../castle/sequence'
import { paced } from '../voice-window'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'
import { STATE_SEQUENCES } from './feel-scene'
import { PAIRS, SMALL, paperThing, type SizeWord } from './parts'

export type SizeAssets = { pip: string; things: string; bg: string }
const GROUND = 640, HEIGHT = 320, X = 158
/** 핍이 되는 크기 */
export const PIP_SIZE = { big: 1.24, small: 0.55 } as const

export async function buildSizeScene(ctx: SceneContext, io: ShellIO, input: { assets: SizeAssets; word: SizeWord }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx, A = inked(input.assets), big = input.word === 'big', back = indoorUrl(A.bg), urls = [A.pip, A.things, back]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), kit = makeBodyKit(PIXI, tex(A.pip))
  const bg = new PIXI.Sprite(tex(back)); bg.anchor.set(0.5, 0.62)
  const world = new PIXI.Container(), glows = new PIXI.Container(), floor = new PIXI.Container(), things = new PIXI.Container(); root.addChild(bg, world); world.addChild(glows, floor, things)
  const pairs = PAIRS.map(p => {
    const make = (h: number, x: number) => {
      const lift = p.art === 'balloon' ? h * 0.34 : 0, box = new PIXI.Container(), thing = paperThing(PIXI, tex(A.things), p.art, p.color, h), k = h / p.h; thing.y = -lift
      if (lift) box.addChild(new PIXI.Graphics().moveTo(0, -lift).bezierCurveTo(22 * k, -lift * 0.6, -18 * k, -lift * 0.3, 0, 0).stroke({ width: Math.max(2, 4 * k), color: 0x8a8490 }))
      box.addChild(thing); box.position.set(x, GROUND); things.addChild(box)
      const wide = p.art === 'balloon' ? 0.16 : p.art === 'car' ? 0.86 : 0.5; floor.addChild(new PIXI.Graphics().ellipse(x, GROUND + 2, h * wide, 5 + 7 * k).fill({ color: 0x463f52, alpha: 0.24 }))
      return { box, x, h: h + lift }
    }
    const one = make(p.h, p.big), two = make(p.h * SMALL, p.small), chosen = big ? one : two, other = big ? two : one
    const r = chosen.h * 0.5 + (big ? 18 : 30), glow = new PIXI.Graphics().circle(chosen.x, GROUND - chosen.h * 0.5, r).fill(0xffe58a); glow.alpha = 0; glows.addChild(glow)
    return { chosen, other, glow, k: 0, hop: 0 }
  })
  const pip = pipRig(PIXI, BODY_RIG, kit.sprite, HEIGHT), base = pip.view.scale.x; pip.view.position.set(X, GROUND); world.addChild(pip.view)
  const shade = new PIXI.Graphics().ellipse(0, 0, 72, 10).fill({ color: 0x463f52, alpha: 0.28 }); shade.position.set(X, GROUND); floor.addChild(shade)
  let clock = 0, grown = 0
  const draw = () => {
    pip.reset(); const b = reduced ? 0 : Math.sin(clock * 2.4), s = 1 + (PIP_SIZE[input.word] - 1) * grown; pip.view.scale.set(base * s); shade.scale.set(s); pip.joint('head').rotation = 0.018 * b; pip.joint('tail').rotation = 0.05 * b
    pip.front('arm-upper-l', grown > 0); pip.front('arm-upper-r', grown > 0)
    if (big) { for (const [side, d] of [['l', 1], ['r', -1]] as const) { pip.joint(`arm-upper-${side}`).rotation = d * grown * (1.3 + 0.06 * b); pip.joint(`arm-lower-${side}`).rotation = d * 0.35 * grown } if (grown > 0.5) pip.mouth('mouthOpen') }
    else if (grown > 0) { pip.reach('l', 714 + 190 * grown, 1346 - 130 * grown, -1); pip.reach('r', 1214 - 190 * grown, 1344 - 130 * grown, 1) } // 두 손을 모아 웅크린다
    for (const p of pairs) { p.glow.alpha = 0.9 * p.k; p.other.box.alpha = 1 - 0.5 * p.k; p.chosen.box.scale.set(1 + 0.08 * p.k); p.chosen.box.y = GROUND - 46 * p.hop }
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.size': over(instant, 0.45, k => { grown = k }, EASE.out); break
      case 'pairs.pick': { const p = pairs[(s.n ?? 1) - 1]; over(instant, 0.3, k => { p.k = k }, EASE.out); if (!instant) void tw.run(0.42, k => { p.hop = Math.sin(Math.PI * k) }, EASE.linear); break }
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h); world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let z = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 600 * fit.scale
    if (y - 558 * z > 0) y = 558 * z
    if (y + 342 * z < h) z = Math.max(z, (h - y) / 342)
    bg.scale.set(z); bg.position.set(w / 2, y); io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h); draw()
  let player: SequencePlayer | null = null
  return {
    urls, used: kit.used, ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: 0 }),
    shed() { /* 덜어 낼 것이 없다 */ }, resize: relayout, destroy() { tw.clear(); player = null },
    tick(dt) { clock += dt; tw.advance(dt); player?.advance(dt); draw() },
    play(name, hooks) { return new Promise<void>(res => { const q = STATE_SEQUENCES[name as keyof typeof STATE_SEQUENCES]; if (!q) { res(); return } player = new SequencePlayer(paced(q, io.voice?.()), (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
