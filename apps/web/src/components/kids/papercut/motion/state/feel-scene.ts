// apps/web/src/components/kids/papercut/motion/state/feel-scene.ts
// 기분 낱말 — happy: 떠오던 빨간 풍선이 핍의 손에 들어온다. sad: 쥐고 있던 그 풍선이 날아가 버린다. 까닭이 먼저고 얼굴이 그다음이다.
import type { Graphics, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { paced } from '../voice-window'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { PIP_AT, pipRig } from '../rig/pip-rig'
import { feelFace } from './face'
import { paperThing, type FeelWord } from './parts'
import sequences from './state-sequences.json'
import { grounded, groundPair, oneSheet } from '../world/ground'

export type FeelAssets = { pip: string; things: string; sky: string; field: string }
export const STATE_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
/** 핍은 오른쪽에 선다: 위 가운데에는 낱말 카드가 뜬다 */
const GROUND = 660, HEIGHT = 520, X = 905, GILLS = [['gill-l', 1], ['gill-r', -1]] as const
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export async function buildFeelScene(ctx: SceneContext, io: ShellIO, input: { assets: FeelAssets; word: FeelWord }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx, A = grounded(input.assets), happy = input.word === 'happy', urls = [A.pip, A.things, A.sky, A.field]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(61), kit = makeBodyKit(PIXI, tex(A.pip))
  const { sky, field } = groundPair(PIXI, tex(A.sky), tex(A.field))
  const world = new PIXI.Container(), shade = new PIXI.Graphics().ellipse(X, GROUND, 106, 13).fill({ color: 0x2c4a1c, alpha: 0.28 }), thread = new PIXI.Graphics(), fx = new PIXI.Container()
  const pip = pipRig(PIXI, BODY_RIG, kit.sprite, HEIGHT); pip.view.position.set(X, GROUND)
  const balloon = paperThing(PIXI, tex(A.things), 'balloon', 'red', 230), face = feelFace(PIXI, pip, input.word, 1), gloom = new PIXI.Graphics().rect(-4000, -4000, 9000, 9000).fill(0x8d9ccf); gloom.blendMode = 'multiply'; gloom.alpha = 0
  root.addChild(sky, field, gloom, world); const flat = oneSheet(ctx, [sky, field]); world.addChild(shade, pip.view, thread, balloon, fx) // 줄이 손에 쥐여 보이게 핍 앞에 둔다

  let view = fitStage(size().w, size().h), clock = 0, have = happy ? 0 : 1, feel = 0, hop = 0
  const draw = () => {
    pip.reset(); const b = reduced ? 0 : Math.sin(clock * 2.4), flap = reduced ? 1 : Math.sin(clock * 9), head = pip.joint('head'), low = happy ? 0 : feel
    if (happy && feel > .12) pip.act(feel < .45 ? 'surprise' : 'joy')
    head.rotation = 0.018 * b + (happy ? 0.05 * feel * flap : 0.1 * low); head.y += 62 * low; pip.joint('body').rotation = 0.035 * low * b; pip.view.scale.y = pip.view.scale.x * (1 - 0.05 * low + 0.012 * low * Math.sin(clock * 1.5)); gloom.alpha = 0.8 * low; if (low > 0) pip.eyes(true, -10 * low, 16 * low); pip.joint('tail').rotation = (happy ? 0.05 + 0.16 * feel : 0.05) * (happy ? flap : b) + 0.3 * low
    for (const [g, d] of GILLS) for (const n of [1, 2, 3]) pip.joint(`${g}${n}`).rotation = d * (0.05 * Math.sin(clock * 2.4 + n) - 0.78 * low + (happy ? 0.12 * feel : 0)) // 슬프면 아가미가 처진다
    // 풍선 쪽 손: 받으려고, 또는 놓치고 나서 뻗었다가 떨군다
    const up = 1 - low, wave = happy ? 26 * feel * flap : 0; pip.front('arm-upper-r', up > 0.1); pip.reach('r', lerp(1230, 1500, up), lerp(1370, 1010, up) + wave, 1)
    if (happy && feel > 0) { pip.front('arm-upper-l', true); pip.joint('arm-upper-l').rotation = 1.7 * feel; pip.joint('arm-lower-l').rotation = feel * (0.35 + 0.35 * flap) }
    face(feel > 0.5 ? 'on' : !happy && have < 0.995 ? 'oh' : 'off', reduced ? 0 : clock)
    const hand = pip.at(world, 'arm-lower-r', PIP_AT.hand.r[0], PIP_AT.hand.r[1]), away = 1 - have
    const sway = reduced ? 0 : Math.sin(clock * 1.7), bx = hand.x + 96 + 10 * sway + 300 * away + 40 * away * sway, by = hand.y - 150 - 980 * away * away - 140 * away
    balloon.position.set(bx, by); balloon.rotation = 0.05 * sway + 0.1 * away; balloon.visible = by > -900
    const end = have > 0.985 ? hand : { x: bx - 26 * away, y: by + 150 }; thread.clear(); if (balloon.visible) thread.moveTo(bx, by - 6).bezierCurveTo(bx + 16, lerp(by, end.y, 0.4), end.x - 18, lerp(by, end.y, 0.7), end.x, end.y).stroke({ width: 4, color: 0x7d7680 })
    if (!happy) { const z = view.scale * (1 + 0.2 * feel); world.scale.set(z); world.position.set(view.x + X * (view.scale - z), view.y + GROUND * (view.scale - z)) } // 우는 얼굴로 다가간다(발은 제자리)
    pip.view.y = GROUND - 60 * hop; shade.alpha = 1 - 0.5 * hop
  }
  const off = new Set<Feature>(), bits: { s: Graphics; vx: number; vy: number; life: number }[] = [], HUES = [0xfccd0c, 0xffffff, 0xfa789e]
  const cheer = () => { if (reduced) return; for (let i = 0, n = off.has('particles') ? 8 : 16; i < n; i++) { const a = -Math.PI * (0.1 + 0.8 * rnd()), v = 260 + 260 * rnd(), s = new PIXI.Graphics().circle(0, 0, 7 + 7 * rnd()).fill(HUES[i % 3]); s.position.set(X + 230 * Math.cos(a), GROUND - 330 + 200 * Math.sin(a)); fx.addChild(s); bits.push({ s, vx: v * Math.cos(a), vy: v * Math.sin(a), life: 0 }) } }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'balloon.come': over(instant, 0.95, k => { have = k }, EASE.out); break
      case 'balloon.leave': over(instant, 1.1, k => { have = 1 - k }, EASE.in); break
      case 'face.feel': over(instant, happy ? 0.25 : 0.6, k => { feel = k }, EASE.out); if (happy && !instant) cheer(); break
      case 'pip.hop': if (!instant) for (const at of [0, 0.5]) void tw.run(0.42, k => { hop = Math.sin(Math.PI * k) }, EASE.linear, at); break
    }
  }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h); view = fit; world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let q = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 548 * fit.scale
    if (y - 558 * q > 0) y = 558 * q
    if (y + 342 * q < h) q = Math.max(q, (h - y) / 342)
    for (const s of [sky, field]) { s.scale.set(q); s.position.set(w / 2, y) } flat.print(w, h)
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h); draw()
  let player: SequencePlayer | null = null
  return {
    urls, used: kit.used, ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { flat.clear(); tw.clear(); player = null },
    tick(dt) {
      clock += dt; tw.advance(dt); player?.advance(dt); draw()
      for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life += dt; if (p.life > 0.9) { p.s.destroy(); bits.splice(i, 1); continue } p.vy += 620 * dt; p.s.x += p.vx * dt; p.s.y += p.vy * dt; p.s.alpha = 1 - (p.life / 0.9) ** 3 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = STATE_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(paced(q, io.voice?.()), (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
