// apps/web/src/components/kids/papercut/motion/cast/how-scene.ts
// 글 없는 시범 — 활동을 처음 만날 때 주인공이 한 번 해 보인다(1.5초). 말도 글도 없고, 정답을 보여 주지 않는다: 카드에는 낱말 대신 무늬만 있다.
// 활동은 서른이 넘어도 아이의 손이 하는 일은 여섯이다: 듣고 누르기 · 끌어다 놓기 · 듣고 말하기 · 따라 긋기 · 책장 넘기기 · 둘 잇기.
import type { Container, Graphics } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, type Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { clamp, ease, hump, moveArm, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { arrive } from '../principles'
import { pipRig } from '../rig/pip-rig'

export const HOW_S = 1.5
export const HOWS = ['tap', 'drag', 'say', 'trace', 'turn', 'pair'] as const
export type How = (typeof HOWS)[number]
const OF: Readonly<Record<string, How>> = {
  'letter-tiles': 'drag', 'sentence-build': 'drag', 'scene-order': 'drag', 'word-sort': 'drag', 'listen-move': 'drag', 'write-picture': 'drag', 'write-frame': 'drag',
  repeat: 'say', 'say-picture': 'say', 'say-frame': 'say', chant: 'say', trace: 'trace', book: 'turn', 'listen-story': 'turn', 'read-alone': 'turn', 'picture-card': 'turn',
  'read-match': 'pair', 'picture-match': 'pair', 'word-bingo': 'pair', 'listen-order': 'pair',
}
/** 활동 이름 → 손이 하는 일. 모르는 활동은 「듣고 누르기」 */
export const howOf = (kind: string): How => OF[kind] ?? 'tap'
/** 시범의 때(k 0~1): 귀 기울임 → 손 내밀기 → 그 일이 됨 → 웃음 */
export const howBeats = (k: number): { hear: number; reach: number; done: number; glad: number } => { const c = (a: number, b: number) => clamp((k - a) / (b - a)); return { hear: ease(c(0, 0.08)) * (1 - ease(c(0.26, 0.34))), reach: ease(c(0.3, 0.42)) * (1 - ease(c(0.8, 0.9))), done: c(0.42, 0.7), glad: ease(c(0.72, 0.8)) } }

const W = 640, H = 360, INK = 0x4b3558, PAPER = 0xfff6df, EDGE = 0xe9c98a, GOLD = 0xffc64a, SEA = 0x3fb8c9
export type HowHandle = SceneHandle & { /** 처음부터 다시 */ again: () => void }
export async function buildHow({ PIXI, root, size, reduced }: SceneContext, input: { how: How; who?: Who; onDone?: () => void }): Promise<HowHandle> {
  const who = input.who ?? leadNow(), urls = [BODY_SHEET, ...(artSheet(who) ? [artSheet(who)!] : [])]; await PIXI.Assets.load(urls); const world = new PIXI.Container(), how = input.how; root.addChild(world)
  const HIGH = 250, FEET = { x: 150, y: 330 }, k0 = HIGH / BODY_RIG.height, shade = new PIXI.Graphics().ellipse(FEET.x, FEET.y, 60, 9).fill({ color: INK, alpha: 0.2 }), P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get(BODY_SHEET)).sprite, HIGH, who), things = new PIXI.Container(), fx = new PIXI.Graphics(); world.addChild(shade, things, P.view, fx)
  /** 무늬만 있는 카드: 0 동그라미 · 1 별 · 2 세모 · -1 빈 카드 */
  const card = (x: number, y: number, mark: number, w = 104, h = 118): Container => { const c = new PIXI.Container(), g = new PIXI.Graphics().roundRect(-w / 2 + 2, -h / 2 + 7, w, h, 20).fill({ color: INK, alpha: 0.2 }).roundRect(-w / 2, -h / 2, w, h, 20).fill(PAPER).stroke({ width: 4, color: EDGE }); const r = Math.min(w, h) * 0.24; if (mark === 0) g.circle(0, 0, r).fill(0xff8f7a); else if (mark === 1) g.star(0, 0, 5, r * 1.15, r * 0.55).fill(GOLD); else if (mark === 2) g.poly([0, -r, r, r * 0.8, -r, r * 0.8]).fill(SEA); c.addChild(g); c.position.set(x, y); things.addChild(c); return c }
  const slot = (x: number, y: number, w = 96, h = 96): Graphics => { const g = new PIXI.Graphics(), n = 18; for (let i = 0; i < n; i += 2) { const p = (u: number): [number, number] => { const t = ((u % 1) + 1) % 1 * 4, s = Math.floor(t), f = t - s; return s === 0 ? [x - w / 2 + w * f, y - h / 2] : s === 1 ? [x + w / 2, y - h / 2 + h * f] : s === 2 ? [x + w / 2 - w * f, y + h / 2] : [x - w / 2, y + h / 2 - h * f] }; const a = p(i / n), b = p((i + 1) / n); g.moveTo(...a).lineTo(...b) } g.stroke({ width: 5, color: 0xffffff, cap: 'round' }); things.addChild(g); return g }
  const cards = how === 'tap' ? [card(330, 150, 0), card(446, 150, 1), card(562, 150, 2)] : how === 'pair' ? [card(340, 110, 1), card(470, 110, 0), card(340, 252, 2), card(470, 252, 1)] : how === 'drag' ? (slot(330, 110), slot(446, 110), slot(562, 110), [card(330, 110, 0, 84, 84), card(446, 262, 1, 84, 84), card(562, 262, 2, 84, 84)]) : how === 'turn' ? [card(400, 180, -1, 150, 190), card(550, 180, 1, 150, 190)] : how === 'say' ? [card(500, 160, 1, 140, 150)] : []
  const pen = new PIXI.Graphics(); things.addChild(pen); const path = (u: number): [number, number] => { const a = -0.5 * Math.PI - u * 1.75 * Math.PI; return [470 + 92 * Math.cos(a), 180 + 92 * Math.sin(a)] }
  let k = reduced ? 1 : 0, t = 0, ended = false
  const ring = (x: number, y: number, u: number) => { if (u > 0 && u < 1) fx.circle(x, y, 26 + 50 * ease(u)).stroke({ width: 7 * (1 - u) + 1, color: GOLD, alpha: 1 - u }) }, arcs = (x: number, y: number, on: number, dir: 1 | -1) => { for (let i = 0; i < 3; i++) { const a = on * clamp(1.4 - Math.abs(((t * 2.6 + i / 3) % 1) - 0.5) * 2); if (a > 0.02) fx.arc(x, y, 20 + 17 * i, dir > 0 ? -0.6 : Math.PI - 0.6, dir > 0 ? 0.6 : Math.PI + 0.6).stroke({ width: 6, color: 0xffffff, alpha: a, cap: 'round' }) } }
  const draw = () => {
    const B = howBeats(reduced ? .62 : k), u = B.done; fx.clear(); const o = rest(P, t, reduced); let y = o.y; P.act(null)
    if (!reduced && B.glad > 0 && k < 1) { P.face('happy'); if (P.act('joy')) y -= 30 * hump(clamp((k - 0.76) / 0.2)); else { moveArm(P, 'l', 1.6, 0.3, B.glad); moveArm(P, 'r', -1.6, -0.3, B.glad) } }
    else if (B.reach > 0.2) { P.turn(0.9); const pose = how === 'say' ? 'talk' : how === 'turn' ? 'page-turn' : how === 'drag' && u < .95 ? 'carry' : 'point'; if (!P.act(pose)) { P.front('arm-upper-r', true); moveArm(P, 'r', -1.3, -0.15, B.reach) } if (how === 'say') P.mouth(Math.sin(t * 17) > -0.2 ? 'mouthOpen' : 'mouthSmile') }
    else if (B.hear > 0.2) { P.turn(0.7); if (how === 'tap' || how === 'say' ? P.act('listen') : P.act('think')) P.face('smile'); if (how !== 'turn' && how !== 'trace') arcs(262, 130, B.hear, -1) }
    P.view.position.set(FEET.x + o.x * k0, FEET.y + y * k0); P.view.scale.set(k0)
    const pop = (c: Container, v: number) => c.scale.set(1 + 0.14 * arrive(clamp(v * 2)) * (1 - ease((v - 0.5) * 2)) - 0.08 * hump(clamp(v * 4)))
    if (how === 'tap') { pop(cards[1], u); if (B.reach > .3) fx.circle(446, 150, 48).stroke({width:5,color:GOLD}); ring(446, 150, u * 1.3) }
    else if (how === 'drag') { const g = ease(u), c = cards[1]; c.position.set(446, 262 - 152 * g - 14 * Math.sin(Math.PI * g)); c.rotation = 0.12 * Math.sin(Math.PI * g); c.scale.set(1 + 0.12 * Math.sin(Math.PI * g)); if (B.reach > .3) fx.circle(446,c.y+24,15).fill(0xff8f7a); if (u > 0.85) ring(446, 110, (u - 0.85) / 0.15 * 0.7 + B.glad * 0.3) }
    else if (how === 'pair') { const a = clamp(u * 2), b = clamp(u * 2 - 1); pop(cards[0], a); pop(cards[3], b); ring(340, 110, a); ring(470, 252, b); if (b > 0) fx.moveTo(340 + 40, 110 + 44).lineTo(380 + 50 * ease(b), 154 + 54 * ease(b)).stroke({ width: 8, color: GOLD, cap: 'round', alpha: 0.9 }) }
    else if (how === 'turn') { const f = Math.cos(Math.PI * ease(u)); cards[1].scale.x = Math.max(0.03, Math.abs(f)) * (f < 0 ? -1 : 1); cards[1].x = 475 + 75 * f; cards[1].skew.y = -0.16 * Math.sin(Math.PI * ease(u)) }
    else if (how === 'say') { arcs(258, 130, B.reach, 1); pop(cards[0], clamp((k - 0.55) / 0.3)) }
    else { pen.clear(); const line = (to: number, w: number, c: number, a = 1) => { pen.moveTo(...path(0)); for (let i = 1; i <= 40; i++) pen.lineTo(...path((to * i) / 40)); pen.stroke({ width: w, color: c, alpha: a, cap: 'round', join: 'round' }) }; line(1, 34, 0xffffff, 0.7); if (u > 0) { line(ease(u), 24, GOLD); const [x, z] = path(ease(u)); if (u < 1) fx.circle(x, z, 20).fill({ color: 0xffffff, alpha: 0.95 }).circle(x, z, 13).fill(0xff8f7a) } }
  }
  const fit = (w: number, h: number) => { const z = Math.min(w / W, h / H); world.scale.set(z); world.position.set((w - W * z) / 2, (h - H * z) / 2) }; const s = size(); fit(s.w, s.h); draw()
  return { urls, resize: fit, ambient: [], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: 0 }), again() { k = reduced ? 1 : 0; ended = false }, tick(dt) { t += dt; if (k < 1) k = Math.min(1, k + dt / HOW_S); draw(); if (k >= 1 && !ended) { ended = true; input.onDone?.() } } }
}
