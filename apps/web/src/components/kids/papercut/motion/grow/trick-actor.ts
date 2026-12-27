// apps/web/src/components/kids/papercut/motion/grow/trick-actor.ts
// 재주를 부리는 핍 한 명: 관절 핍 · 물건 · 발밑 그늘 · 먼지. 홈의 재주 부품과 레벨을 마친 순간(symbol)이 같이 쓴다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import type { Who } from './cast'
import { flavour, rest } from './stances'
import { seeded } from '../core'
import type { SceneContext } from '../PixiStage'
import { pipRig, type PipRig } from '../rig/pip-rig'
import atlas from './trick-atlas.json'
import { poseTrick, TRICKS, type Trick, type TrickProp, type TrickWord } from './tricks'

export const TRICK_ATLAS = '/kids/papercut/grow/trick-atlas.webp'
export type TrickActor = {
  view: Container; pip: PipRig
  /** 재주를 시작한다. 끝나면 풀린다. 다른 재주를 누르면 앞의 것은 그 자리에서 끝난다 */
  play: (w: TrickWord, /** 이 안에 끝낸다(없으면 그 재주의 길이) */ ms?: number) => Promise<void>
  busy: () => TrickWord | null
  tick: (dt: number) => void
  /** 멈춘 화면: 그 재주의 가장 잘 읽히는 자세 */
  still: (w: TrickWord | null) => void
}
/** 움직임 줄이기에서 보여 줄 한 장(0~1). 없으면 0.5 */
const STILL_AT: Partial<Record<TrickWord, number>> = { jump: 0.7, kick: 0.5, throw: 0.36, leap: 0.46, turn: 0.2, knock: 0.31, sing: 0.7, push: 0.5 }

/** h = 키(장면 단위). view 의 원점은 두 발 사이 땅 */
export function trickActor(PIXI: SceneContext['PIXI'], art: { pip: Texture; props: Texture }, h: number, opt: { reduced: boolean; hit?: () => void; who?: Who }): TrickActor {
  const U = h / BODY_RIG.height, kit = makeBodyKit(PIXI, art.pip), pip = pipRig(PIXI, BODY_RIG, kit.sprite, h, opt.who), view = new PIXI.Container(), back = new PIXI.Container(), front = new PIXI.Container(), dust = new PIXI.Container(), rnd = seeded(7)
  const own = new PIXI.Graphics().ellipse(0, 0, 330 * U, 34 * U).fill({ color: 0x2c4a1c, alpha: 0.26 }), body = new PIXI.Container(); view.addChild(own, back, body, front, dust); body.addChild(pip.view)
  const made = new Map<TrickProp, Sprite>(), bits: { s: Sprite; vx: number; vy: number; life: number }[] = []
  const get = (n: TrickProp): Sprite => { let s = made.get(n); if (!s) { if (n === 'cookie' || n === 'cookieBit') s = kit.sprite(n); else { const f = atlas.frames[n]; s = new PIXI.Sprite(new PIXI.Texture({ source: art.props.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })) } s.anchor.set(0.5); front.addChild(s); made.set(n, s) } return s }
  const puff = (x: number) => { opt.hit?.(); if (opt.reduced) return; for (let i = 0; i < 9; i++) { const s = kit.sprite('dust'); s.scale.set(s.scale.x * U * 5 * (0.5 + 0.7 * rnd())); s.position.set(x + (rnd() - 0.5) * 300 * U, -10 * U); dust.addChild(s); const d = i % 2 ? 1 : -1; bits.push({ s, vx: d * (420 + 520 * rnd()) * U, vy: -(160 + 240 * rnd()) * U, life: 0 }) } }
  let span = 1, clock = 0, now: TrickWord | null = null, k = 0, done: (() => void) | null = null, struck = 0, frozen: TrickWord | null = null
  const draw = () => {
    pip.reset(); for (const s of ['l', 'r']) pip.joint(`arm-upper-${s}`).scale.set(1); pip.joint('body').scale.set(1)
    for (const s of made.values()) s.visible = false
    const t = opt.reduced ? 0.4 : clock, b = opt.reduced ? 0 : Math.sin(t * 2.3), w = now ?? frozen
    // 쉬는 숨: 재주가 도는 동안에도 밑에 깔린다
    pip.joint('head').rotation = 0.02 * b; pip.joint('tail').rotation = 0.08 * Math.sin(t * 1.8); for (const [i, n] of ['1', '2', '3'].entries()) { pip.joint(`gill-l${n}`).rotation = 0.05 * Math.sin(t * 2.6 + i); pip.joint(`gill-r${n}`).rotation = -0.05 * Math.sin(t * 2.6 + i + 0.4) }
    if (t % 3.7 > 3.56) pip.eyes(false)
    let q = { x: 0, y: 0, r: 0, sx: 1, sy: 1, ...(w ? poseTrick(pip, w, now ? k : STILL_AT[w] ?? 0.5, t, (n, a) => { const s = get(n); (a.behind ? back : front).addChild(s); s.visible = true; { const m = n === 'door' || n === 'water' ? 0 : Math.max(0, Math.min(1, (-a.y - 250) / 250)), at = pip.board(963 + a.x, 1800 + a.y); s.position.set((a.x + (at.x - a.x) * m) * U, (a.y + (at.y - a.y) * m) * U) } s.scale.set((a.w * U) / s.texture.width); s.rotation = a.r ?? 0; s.alpha = a.alpha ?? 1 }) : {}) }
    if (w) q = flavour(pip, now ? k : 0.5, q); else { if (!opt.reduced && clock > 0) { const o = rest(pip, t); q.x = o.x; q.y = o.y } q.sy = 1 + 0.008 * b }
    const base = h / BODY_RIG.height; pip.view.scale.set(base * q.sx, base * q.sy); pip.view.rotation = q.r; pip.view.position.set(q.x * U, q.y * U)
    const up = Math.max(0, Math.min(1, -q.y / 620)); own.position.set(q.x * U, 0); own.scale.set((1 - 0.4 * up) * Math.max(0.5, Math.abs(q.sx))); own.alpha = 1 - 0.55 * up
  }
  const end = () => { const f = done; now = null; done = null; f?.() }
  draw()
  return {
    view, pip, busy: () => now,
    play(w, ms = TRICKS[w].ms) { end(); span = ms; frozen = null; if (opt.reduced) { frozen = w; draw(); return new Promise(r => { setTimeout(r, 900) }) } now = w; k = 0; struck = 0; return new Promise(r => { done = r }) },
    still(w) { frozen = w; draw() },
    tick(dt) {
      clock += dt
      if (now) { const T: Trick = TRICKS[now]; k += (dt * 1000) / span; while (T.hit && struck < T.hit.length && k >= T.hit[struck]) { struck++; puff(now === 'kick' ? 330 * U : pip.view.x) } if (k >= 1) end() }
      for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life += dt / 0.6; if (p.life >= 1) { p.s.destroy(); bits.splice(i, 1); continue } p.vy += 900 * U * dt; p.s.x += p.vx * dt * (1 - p.life); p.s.y = Math.min(-4 * U, p.s.y + p.vy * dt); p.s.alpha = 0.85 * (1 - p.life) }
      draw()
    },
  }
}
