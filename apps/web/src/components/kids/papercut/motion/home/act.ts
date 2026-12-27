// apps/web/src/components/kids/papercut/motion/home/act.ts
// 여러 낱말 장면이 같이 쓰는 틀 — 관절 핍, 시계, 흩어지는 조각, 시간표 돌리기. 장면마다 다른 것은 그림을 놓는 일(draw)과 동작(perform)뿐이다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { pipRig, type PipRig } from '../rig/pip-rig'
import { groupOf } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { benchUrl, grounded, groundPair, groundUrl, oneSheet } from '../world/ground'

export type Ease = (t: number) => number
export type Act = { draw: () => void; perform: (move: string, n: number, instant: boolean) => void }
export type Desk = {
  world: Container; fx: Container; pip: PipRig; still: boolean; rnd: () => number
  clock: () => number
  /** 0 → 1. 건너뛸 때(instant)는 곧바로 1 */
  over: (instant: boolean, dur: number, on: (k: number) => void, ease?: Ease, delay?: number) => void
  /** 흩어졌다 사라지는 조각 */
  toss: (s: Sprite, x: number, y: number, vx: number, vy: number, g?: number, life?: number) => void
  /** 숨쉬는 핍. joy = 기뻐 두 팔을 든다 */
  breathe: (joy?: number) => void
}
/** bg 의 바닥 선이 놓이는 높이(세계 단위) */
export type Back = { kind: 'kitchen'; url: string } | { kind: 'room'; url: string } | { kind: 'field'; sky: string; field: string }
const LINE = { kitchen: 566, room: 600, field: 548 } as const

export async function stageAct(ctx: SceneContext, io: ShellIO, input: { back: Back; pip: string; sheet: string; height: number; plays: Readonly<Record<string, Sequence>>; /** 더 받을 그림 */ more?: string[] }, set: (d: Desk, sheet: Texture, tex: (url: string) => Texture) => Act): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx, B = input.back, W = B.kind === 'field' ? grounded(B) : B, backs = B.kind === 'field' ? [(W as Extract<Back, { kind: 'field' }>).sky, (W as Extract<Back, { kind: 'field' }>).field] : [B.kind === 'room' ? groundUrl(B.url, 'room') : benchUrl(B.url)], urls = [input.sheet, input.pip, ...backs, ...(input.more ?? [])]
  await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), kit = makeBodyKit(PIXI, tex(input.pip))
  const bg = B.kind === 'field' ? (p => [p.sky, p.field])(groundPair(PIXI, tex(backs[0]), tex(backs[1]))).map(s => root.addChild(s)) : backs.map(u => { const s = new PIXI.Sprite(tex(u)); s.anchor.set(0.5, 0.62); root.addChild(s); return s }), flat = oneSheet(ctx, bg)
  const world = new PIXI.Container(), fx = new PIXI.Container(); root.addChild(world)
  // 멀리서 바라보는 장면(키 250 아래)에서는 머리가 작은 둘째 · 셋째 무리를 조금 크게 세워 얼굴이 읽히게 한다
  const far = input.height <= 250 ? [1, 1.12, 1.22][groupOf(leadNow()) - 1] : 1, pip = pipRig(PIXI, BODY_RIG, kit.sprite, input.height * far), off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; life: number; max: number }[] = []
  let clock = 0
  const act = set({
    world, fx, pip, still: reduced, rnd: seeded(71), clock: () => clock,
    over: (instant, dur, on, ease = EASE.out, delay = 0) => { if (instant) on(1); else { if (!delay) on(ease(0)); void tw.run(dur, on, ease, delay) } },
    toss: (s, x, y, vx, vy, g = 900, life = 0.8) => { if (reduced || (off.has('particles') && bits.length % 2)) { s.destroy(); return } s.position.set(x, y); fx.addChild(s); bits.push({ s, vx, vy, g, life: 0, max: life }) },
    breathe: (joy = 0) => {
      pip.reset(); const b = reduced ? 0 : Math.sin(clock * 2.4), flap = reduced ? 1 : Math.sin(clock * 9)
      pip.joint('head').rotation = 0.018 * b + 0.04 * joy * flap; pip.joint('tail').rotation = 0.05 * b + 0.14 * joy * flap
      if (joy > 0) { for (const [side, d] of [['l', 1], ['r', -1]] as const) { pip.front(`arm-upper-${side}`, true); pip.joint(`arm-upper-${side}`).rotation = d * 1.5 * joy; pip.joint(`arm-lower-${side}`).rotation = d * joy * (0.35 + 0.3 * flap) } if (joy > 0.5) pip.mouth('mouthOpen') }
    },
  }, tex(input.sheet), tex); world.addChild(fx)
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => { if (!instant && s.sound) hooks.sound(s.sound); if (s.part === 'line') { if (!instant) hooks.say() } else act.perform(`${s.part}.${s.move}`, s.n ?? 1, instant) }
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h); world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let z = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + LINE[B.kind] * fit.scale
    if (y - 558 * z > 0) y = 558 * z
    if (y + 342 * z < h) z = Math.max(z, (h - y) / 342)
    for (const s of bg) { s.scale.set(z); s.position.set(w / 2, y) } flat.print(w, h)
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h); act.draw()
  let player: SequencePlayer | null = null
  return {
    urls, used: kit.used, ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f) }, resize: relayout, destroy() { flat.clear(); tw.clear(); player = null },
    tick(dt) {
      clock += dt; tw.advance(dt); player?.advance(dt); act.draw()
      for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life += dt; if (p.life > p.max) { p.s.destroy(); bits.splice(i, 1); continue } p.vy += p.g * dt; p.s.x += p.vx * dt; p.s.y += p.vy * dt; p.s.alpha = 1 - (p.life / p.max) ** 4 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = input.plays[name]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
