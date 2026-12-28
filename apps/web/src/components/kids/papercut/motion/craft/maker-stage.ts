// apps/web/src/components/kids/papercut/motion/craft/maker-stage.ts
// 핍 짓기의 무대 — 풀밭에 선 「나」가 지은 말대로 된다. 곁에는 앞선 주인공들이 서서 보고, with 로 부른 친구가 걸어 들어온다. 누름과 글은 DOM(Maker)이 그린다.
import type { Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded } from '../core'
import { BODY_SHEET, castSheet, type Who } from '../grow/cast'
import { GEAR_ATLAS } from '../grow/gear'
import { companions, leadNow } from '../grow/growth'
import { hello, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { friendArt, friendRig, FRIENDS, type Friend, type FriendName } from '../rig/friend-rig'
import { pipRig, type PipRig } from '../rig/pip-rig'
import { holdPose } from './craft-rig'
import { craftNow, watchCraft } from './craft-state'
import { cutPicture } from './cut-picture'
import { groundMark, groundPair, groundUrl, oneSheet } from '../world/ground'

const P = '/kids/papercut', SKY = `${P}/weather/sky-bg.webp`, FIELD = `${P}/weather/field.webp`
export type MakerStage = SceneHandle & { /** 읽지 못한 말: 갸웃한다 */ puzzle: () => void; /** 곁 친구를 누를 자리(무대 비율 0~1) */ spots: () => { who: Who; x: number; y: number; w: number; h: number }[] }
export async function buildMakerStage(ctx: SceneContext, input: { speaking: () => boolean; sound: (n: string) => void }): Promise<MakerStage> {
  const { PIXI, root, size, reduced } = ctx, me = leadNow(), by = companions(); const SKY_ = groundUrl(SKY, 'sky'), FIELD_ = groundUrl(FIELD, 'field'), peak = groundMark(SKY_); await PIXI.Assets.load([...(peak ? [peak] : []), SKY_, FIELD_, BODY_SHEET, GEAR_ATLAS, ...[me, ...by].flatMap(w => (w === 'pip' ? [] : [castSheet(w)]))])
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(5), kit = makeBodyKit(PIXI, tex(BODY_SHEET)), { sky, field, mark } = groundPair(PIXI, tex(SKY_), tex(FIELD_), peak ? tex(peak) : null), world = new PIXI.Container(); root.addChild(sky, ...(mark ? [mark] : []), field, world); const flat = oneSheet(ctx, mark ? [sky, mark, field] : [sky, field])
  const H = 300, k = H / BODY_RIG.height, shade = (r: number) => new PIXI.Graphics().ellipse(0, 0, r, r * 0.14).fill({ color: 0x2c4a1c, alpha: 0.28 })
  const stand = (who: Who, x: number, y: number, h: number) => { const box = new PIXI.Container(), R = pipRig(PIXI, BODY_RIG, kit.sprite, h, who); box.position.set(x, y); box.addChild(shade(h * 0.24), R.view); world.addChild(box); return { who, R, box, x, y, h, k: h / BODY_RIG.height } }
  const beside = by.map((w, i) => stand(w, -300 - i * 140, -34 - i * 10, 180)), lead = new PIXI.Container(), pip: PipRig = pipRig(PIXI, BODY_RIG, kit.sprite, H, me), under = shade(74), dust = new PIXI.Container(); lead.addChild(under, pip.view); world.addChild(lead, dust); pip.craft.full(true)
  // ── 함께 온 친구: 섬 친구는 관절로, 낱말로 배운 동물은 그 낱말 그림으로 ──
  const guest = new PIXI.Container(); world.addChild(guest); let pal: { name: string; friend?: Friend; pic?: Sprite } | null = null, come = 0, asked = 0
  const invite = async () => {
    const { look, pictureOf } = craftNow(), name = look.friend ?? null; if (name === (pal?.name ?? null)) return
    const my = ++asked; if (pal) { const c0 = come; await tw.run(0.24, v => { come = c0 * (1 - v) }, EASE.in); if (my !== asked) return; guest.removeChildren().forEach(c => c.destroy({ children: true })); pal = null } if (!name) return
    const made: { name: string; friend?: Friend; pic?: Sprite } = { name }
    if (name in FRIENDS) { const u = friendArt(name as FriendName); await PIXI.Assets.load(u); if (my !== asked || world.destroyed) return; made.friend = friendRig(PIXI, name as FriendName, tex(u), 236); guest.addChild(shade(60), made.friend.view) }
    else { const p = pictureOf(name), cut = p ? await cutPicture(p) : null; if (!cut || my !== asked || world.destroyed) return; const s = new PIXI.Sprite(new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: cut.canvas }) })); s.anchor.set(0.5, 0.97); s.scale.set(170 / Math.max(cut.w, cut.h)); made.pic = s; guest.addChild(shade(58), s) }
    pal = made; come = 0; void tw.run(0.7, v => { come = v }, EASE.linear)
  }
  // ── 말이 몸이 되는 순간: 움츠렸다 → 바뀌며 톡 튀어 오르고 → 저마다의 몸짓 ──
  let clock = 0, pop = -1, hi = -1, odd = -1, busy = false; const bits: { s: Sprite; vx: number; vy: number; life: number }[] = []
  const puff = () => { if (reduced) return; for (let i = 0; i < 14; i++) { const s = kit.sprite('dust'), a = (i / 14) * Math.PI * 2; s.scale.set(s.scale.x * (0.7 + 0.7 * rnd())); s.position.set(Math.cos(a) * 40, -120 + Math.sin(a) * 70); dust.addChild(s); bits.push({ s, vx: Math.cos(a) * (150 + 120 * rnd()), vy: Math.sin(a) * 130 - 60, life: 0 }) } }
  const changed = () => { void invite(); if (reduced) return; odd = -1; if (!busy) puff(); busy = true; pop = 0; hi = -1; input.sound('lift'); void tw.run(0.46, v => { pop = v }, EASE.linear).then(() => { pop = -1; busy = false }) }, off = watchCraft(changed); void invite()
  const hump = (v: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, v)))
  const draw = () => {
    for (const [i, a] of beside.entries()) { const o = rest(a.R, clock + i * 1.3 + 0.6, reduced); a.R.view.position.set(o.x * a.k, o.y * a.k); a.R.turn(0.6); if (pop >= 0) a.R.face('happy') }
    const o = hi >= 0 ? hello(pip, hi, clock) : { ...rest(pip, clock, reduced), sx: 1, sy: 1 }; holdPose(pip, pip.craft.things(), 1, reduced ? 0 : clock)
    if (pop >= 0) pip.face(pop < 0.3 ? 'oh' : 'happy')
    const tilt = odd >= 0 ? hump(odd) : 0; if (tilt > 0) { pip.joint('head').rotation = 0.3 * tilt; pip.joint('body').rotation = 0.04 * tilt; pip.front('arm-upper-l', true); pip.reach('l', 714 + 160 * tilt, 1346 - 380 * tilt, -1); pip.face('think'); pip.turn(-0.5 * tilt) } // 손을 턱에 대고 갸웃
    const up = pop < 0 ? 0 : hump((pop - 0.24) / 0.6), dip = pop < 0 ? 0 : hump(pop / 0.26) + 0.7 * hump((pop - 0.8) / 0.2); pip.view.position.set(o.x * k, o.y * k - 46 * up); pip.view.scale.set(k * o.sx * (1 + 0.1 * dip), k * o.sy * (1 - 0.13 * dip + 0.06 * up)); under.scale.set(1 - 0.3 * up)
    if (pal) { const x = 420 - 190 * EASE.out(come), hop = reduced ? 0 : Math.abs(Math.sin(come * Math.PI * 3)) * 16 * (1 - come); guest.position.set(x, 4 - hop); guest.alpha = Math.min(1, come * 4); pal.friend?.pose(clock, { joy: pop >= 0 ? 0.6 : 0, look: -0.7, still: reduced }); if (pal.pic) pal.pic.rotation = reduced ? 0 : 0.03 * Math.sin(clock * 2.4) }
  }
  let W = 1, HH = 1, z = 1, at = { x: 0, y: 0 }
  const relayout = (w: number, h: number) => { W = w; HH = h; z = Math.min(h / 470, w / 900); at = { x: w * (by.length > 1 ? 0.6 : by.length ? 0.54 : 0.48), y: h * 0.88 }; world.scale.set(z); world.position.set(at.x, at.y); let s = Math.max(w / 1500, h / 900); const y = h * 0.66; if (y - 558 * s > 0) s = y / 558; if (y + 342 * s < h) s = Math.max(s, (h - y) / 342); for (const b of mark ? [sky, mark, field] : [sky, field]) { b.scale.set(s); b.position.set(w / 2, y) } flat.print(w, h) }
  const s0 = size(); relayout(s0.w, s0.h); draw()
  return {
    urls: [SKY_, FIELD_], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(input.speaking(), reduced), particles: bits.length }), resize: relayout, destroy() { off(); flat.clear(); tw.clear() },
    tick(dt) { clock += dt; tw.advance(dt); for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt / 0.5; if (b.life >= 1) { b.s.destroy(); bits.splice(i, 1); continue } b.s.x += b.vx * dt * (1 - b.life); b.s.y += b.vy * dt * (1 - b.life); b.s.alpha = 0.9 * (1 - b.life) } draw() },
    puzzle() { if (reduced) return; odd = 0; void tw.run(1.3, v => { odd = v >= 1 ? -1 : v }, EASE.linear) },
    spots: () => beside.map(a => ({ who: a.who, x: (at.x + (a.x - 62) * z) / W, y: (at.y + (a.y - 236) * z) / HH, w: (124 * z) / W, h: (240 * z) / HH })),
  }
}
