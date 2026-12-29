// apps/web/src/components/kids/papercut/motion/world/arrival.ts
// 새 그림의 닿음과 떠남 — 섬에 닿은 날(섬이 카메라에 들어오고 주인공이 걸어 들어온다), 섬을 마친 날(등대에 불이 켜지고 친구가 그 섬의 작은 것을 건넨다), 열린 바다에 닿은 날(항구).
// 종이배 · 구름의 장면(island-scene · passage-scene)과 같은 자리에서 같은 이름의 연출로 불린다. 새 주인공으로 설 때만 이것이 대신 선다.
import type { Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET } from '../grow/cast'
import { growthNow, leadOf } from '../grow/growth'
import { clamp, ease, hello, rest, step } from '../grow/stances'
import { react } from '../grow/react'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'
import { buddiesOf, sheetArt, sheetBuddy } from '../rig/sheet-buddy'
import { islandPlace, lightPlace, PLACE_H, tokenUrl, type PlaceName } from './anime'
import { buildPlace } from './place'

export type ArrivalKind = 'arrive' | 'leave' | 'sea'
/** 길이(초). 앞의 장면들(6초)보다 길지 않다 */
export const ARRIVAL_S = { full: 5.4, short: 2.6 } as const
export const arrivalPlace = (kind: ArrivalKind, island: number): PlaceName => (kind === 'sea' ? 'harbor' : kind === 'leave' ? lightPlace(island) : islandPlace(island))
/** 한 장면의 때: 0~1 로 나눈 마디 */
export function beats(k: number): { pan: number; walk: number; look: number; lamp: number; give: number; glad: number; wave: number } {
  const c = (a: number, b: number) => clamp((k - a) / (b - a)); return { pan: ease(c(0, 0.42)), walk: c(0.04, 0.38), look: c(0.38, 0.6), lamp: ease(c(0.1, 0.3)), give: c(0.3, 0.52), glad: c(0.54, 0.76), wave: c(0.76, 0.98) }
}
export async function buildArrival(ctx: SceneContext, io: ShellIO, input: { kind: ArrivalKind; island: number }): Promise<ShellHandle> {
  const { PIXI, size, reduced } = ctx, { kind, island } = input, leave = kind === 'leave', who = leadOf({ ...growthNow(), islandsDone: kind === 'sea' ? 6 : Math.max(0, island - 1) }), arts = leave ? buddiesOf(island).flatMap(n => sheetArt(n) ?? []).slice(-2) : [], token = leave ? tokenUrl(island) : null, urls = [BODY_SHEET, artSheet(who)!, ...arts.map(a => a.sheet), ...(token ? [token] : [])]
  await PIXI.Assets.load(urls); const tex = (u: string) => PIXI.Assets.get<Texture>(u), S = await buildPlace(ctx, arrivalPlace(kind, island)), H = PLACE_H * 0.36, k0 = H / BODY_RIG.height, kit = makeBodyKit(PIXI, tex(BODY_SHEET)), P = pipRig(PIXI, BODY_RIG, kit.sprite, H, who), Y = 1080, X = leave ? 760 : 900, FROM = leave ? 420 : -190
  const shade = (x: number, y: number, r: number) => { const g = new PIXI.Graphics().ellipse(0, 0, r, r * 0.15).fill({ color: 0x4a2c3a, alpha: 0.24 }); g.position.set(x, y); S.on.addChild(g); return g }, foot = shade(FROM, Y, H * 0.22); S.on.addChild(P.view); P.view.zIndex = Y
  const pals = arts.map((a, i) => { const h = PLACE_H * 0.25, x = 1180 + i * 290, y = 1050 + (i % 2) * 40, R = sheetBuddy(PIXI, a, tex(a.sheet), h, reduced); shade(x, y, h * 0.34); R.view.position.set(x, y); R.view.zIndex = y; R.toward(-1); S.on.addChild(R.view); return { R, x, y, h } })
  let gift: Sprite | null = null; if (token) { gift = new PIXI.Sprite(tex(token)); gift.anchor.set(0.5); gift.zIndex = Y + 5; gift.visible = false; S.on.addChild(gift) }
  let k = reduced ? 1 : 0, len: number = ARRIVAL_S.full, on: { hooks: ShellHooks; done: () => void; said: boolean; rung: number } | null = null, clock = 0
  const draw = (dt: number) => {
    const B = beats(k), t = clock, going = B.walk > 0 && B.walk < 1 && !reduced, x = FROM + (X - FROM) * B.walk; let q: { x: number; y: number; sx?: number; sy?: number } = { x: 0, y: 0 }
    P.reset(); P.act(null)
    if (going) q = step(P, Math.floor(t * 12) % 8); else if (B.wave > 0 && B.wave < 1) q = hello(P, B.wave, t); else if (B.glad > 0 && B.glad < 1) q = react(P, 'right', B.glad, t); else { q = rest(P, t, reduced); if (B.walk >= 1 && k < 0.7) { P.turn(0.8); if (leave) { if (B.give > 0 && (B.give < 1 ? P.act('surprise') : P.act('carry') || P.act('talk'))) P.face(B.give < 1 ? 'oh' : 'happy') } else { P.act(B.look > 0.12 ? 'point' : null); P.face('happy') } } else P.face('happy') }
    P.view.position.set(x + q.x * k0, Y + q.y * k0); P.view.scale.set(k0 * (q.sx ?? 1), k0 * (q.sy ?? 1)); foot.x = x
    pals.forEach((b, i) => { const g = B.give, w = B.wave; if (g > 0 && g < 1 && i === 0) b.R.act('hello', g); else if (B.glad > 0 && B.glad < 1) b.R.act('joy', clamp(B.glad * 1.05 - i * 0.05)); else if (w > 0 && w < 1) b.R.act('hello', clamp(w)); else b.R.act('rest', 0); b.R.look(-6, 0); b.R.tick(dt) })
    if (gift && pals.length) { // 친구 앞에서 떠올라 아이의 손 앞으로 온다. 거기 머문다
      const g = ease(B.give), a = pals[0], hx = X + H * 0.46, hy = Y - H * 0.7; gift.visible = B.give > 0; const pop = reduced ? 1 : Math.min(1, B.give * 5) * (1 + 0.16 * Math.sin(Math.PI * clamp(B.glad * 3))); gift.scale.set((H * 0.42 * pop) / gift.texture.height); gift.position.set(a.x - a.h * 0.4 + (hx - a.x + a.h * 0.4) * g, a.y - a.h * 0.6 + (hy - a.y + a.h * 0.6) * g - 170 * Math.sin(Math.PI * g) + 4 * Math.sin(t * 2.4)); gift.rotation = 0.25 * Math.sin(Math.PI * g * 2)
    }
    S.beam(leave ? B.lamp : 0.35); S.look(leave ? 0.9 * (1 - B.pan) + 0.1 : 1 - 1.15 * B.pan); S.tick(t, ambientScale(io.listening(), reduced))
  }
  const step_ = (dt: number) => {
    clock += dt; if (on) { if (!reduced) k = Math.min(1, k + dt / len); const B = beats(k), h = on
      if (!h.said && k >= (leave ? 0.54 : 0.42)) { h.said = true; h.hooks.say() } const bells: [boolean, string][] = [[B.walk > 0, 'swish'], [leave ? B.lamp > 0.2 : B.walk >= 1, leave ? 'chime' : 'tap'], [leave ? B.give > 0 : B.glad > 0, 'lift'], [B.glad > (leave ? 0 : 0.2), 'finish']]; while (h.rung < bells.length && bells[h.rung][0]) h.hooks.sound(bells[h.rung++][1])
      if (k >= 1) { on = null; h.done() } }
    draw(dt)
  }
  const relayout = (w: number, h: number) => { S.resize(w, h); io.onFit(fitStage(w, h)) }; const s0 = size(); relayout(s0.w, s0.h); draw(0)
  return {
    urls: [...urls, ...S.urls], used: () => ['place', 'hero', ...(leave ? ['friends', 'token'] : [])], ambient: ['light'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: S.motes() }), shed: S.shed, resize: relayout, destroy() { on = null },
    tick: dt => step_(dt), play(name, hooks) { len = name.endsWith('-short') ? ARRIVAL_S.short : ARRIVAL_S.full; if (!reduced) k = 0; return new Promise<void>(done => { on = { hooks, done, said: false, rung: 0 } }) }, skip() { if (on) { k = 0.9999 } },
  }
}
