// apps/web/src/components/kids/papercut/motion/cast/grow-scene.ts
// 주인공이 자라는 장면(섬 3 · 5 마침). 누구를 다시 고르지 않는다: 같은 아이가 한 모습 자란다.
// 새 그림: 빛조각이 가슴으로 모이고(light-gather) 발뒤꿈치에서 자람의 빛이 솟고(growth) 큰 반짝임이 가슴을 덮는 한 순간에 모습이 바뀐다(spark-large). 몸을 가로지르는 금이 없다.
//   (층 그림이 없던 때의 길) 두 손을 내려다본다(예비) → 배운 말의 빛 띠가 발에서 머리로 감아 오르고, 띠가 지나간 자리부터 새 모습이다 → 쭉 펴며 내려앉는다(넘침 · 뒤따름) → 저를 보고, 아이를 보고 웃는다.
// 번쩍이는 흰 그림자로 바꾸지 않는다. 잃는 것도 값도 없다. 길이는 앞의 만남 장면과 같다.
import type { Graphics } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import type { Fit, HitBox } from '../castle/gate-scene'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded } from '../core'
import { artSheet, BODY_SHEET, groupOf, type Who } from '../grow/cast'
import { ease, hello, moveReach, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { animeNow, lightPlace } from '../world/anime'
import { arrive, keepVolume } from '../principles'
import { fx, fxUrl } from '../rig/fx'
import { sheetArt, sheetBuddy } from '../rig/sheet-buddy'
import { pipRig, type PipRig } from '../rig/pip-rig'
import { FLOOR, momentStage, speaking, type Backdrop, type Talk } from './moment-stage'
import type { Texture } from 'pixi.js'

/** 자라는 동안(ms). 만남 장면의 MEET_MS 와 같다 */
export const GROW_MS = 2400
/** 자란 만큼 키도 커 보인다 */
const GREW = 1.14, HIGH = 430, X = 640, /** 새 그림이 모습을 바꾸는 순간. 큰 반짝임이 가장 클 때다 */ SWAP = 0.5
const c01 = (v: number) => Math.min(1, Math.max(0, v))
/** k 0→1: 띠가 오른 높이(0 발 · 1 머리 위) · 앞 모습의 웅크림 · 새 모습의 펴짐. 순수한 셈 */
export function growing(k: number): { rise: number; gaze: number; press: number; spread: number; glow: number; own: number } {
  return { rise: k < 0.24 ? 0 : k > 0.56 ? 1 : k < 0.5 ? 0.6 * ease((k - 0.24) / 0.26) : 0.6 + 0.4 * ((k - 0.5) / 0.06), gaze: ease(k / 0.12) * (1 - ease((k - 0.24) / 0.1)), press: Math.sin(Math.PI * c01((k - 0.12) / 0.16)), spread: arrive((k - 0.5) / 0.16) * (1 - ease((k - 0.74) / 0.14)), glow: Math.sin(Math.PI * c01((k - 0.16) / 0.6)), own: ease((k - 0.76) / 0.08) * (1 - ease((k - 0.92) / 0.08)) }
}
export type GrowHandle = SceneHandle & { hit: HitBox; enter: (sound: (n: string) => void) => Promise<void>; /** 누르면 다시 인사한다 */ poke: (sound: (n: string) => void) => void; done: (sound: (n: string) => void) => Promise<void>; skip: () => void; tell: (t: Talk | null) => void }

export async function buildGrowScene(ctx: SceneContext, input: { from: Who; to: Who; backdrop?: Backdrop; onFit: (f: Fit) => void }): Promise<GrowHandle> {
  const { PIXI, reduced } = ctx, tw = new Tweens(reduced), anime = animeNow(input.from) && animeNow(input.to), pal = anime ? sheetArt(groupOf(input.to) === 2 ? 'vun' : 'wem') : null, urls = [...(pal ? [pal.sheet] : []), BODY_SHEET, ...(anime && !reduced ? (['light-gather', 'growth', 'spark-large'] as const).map(fxUrl) : []), ...[input.from, input.to].flatMap(w => artSheet(w) ?? [])]; await PIXI.Assets.load(urls)
  const S = await momentStage(ctx, groupOf(input.to), input.onFit, input.backdrop, anime ? lightPlace(groupOf(input.to) === 2 ? 3 : 5) : undefined), kit = makeBodyKit(PIXI, PIXI.Assets.get<Texture>(BODY_SHEET)), k = HIGH / BODY_RIG.height, box = new PIXI.Container(); box.position.set(X, FLOOR); S.world.addChild(box)
  const friend = pal && sheetBuddy(PIXI, pal, PIXI.Assets.get<Texture>(pal.sheet), HIGH * .54, reduced)
  if (friend) {
    const shadow = S.shade(HIGH * .54)
    shadow.position.set(X + 345, FLOOR)
    friend.view.position.set(X + 345, FLOOR)
    friend.toward(-1)
    S.world.addChild(shadow, friend.view)
  }
  const rig = (w: Who) => { const R = pipRig(PIXI, BODY_RIG, kit.sprite, HIGH, w), hold = new PIXI.Container(), cut = new PIXI.Graphics(); hold.addChild(R.view); box.addChild(hold, cut); return { R, hold, cut } }
  const shade = S.shade(HIGH); box.addChild(shade); const behind = new PIXI.Graphics(), up = fx(PIXI, 'growth', 900), gather = fx(PIXI, 'light-gather', 620); gather.view.y = -HIGH * 0.36; box.addChild(behind, up.view, gather.view); const old = rig(input.from), now = rig(input.to), front = new PIXI.Graphics(), veil = fx(PIXI, 'growth', 760), star = fx(PIXI, 'spark-large', 884); box.addChild(front, veil.view, star.view); veil.view.alpha = 0.55; star.view.y = -HIGH * 0.61
  const COLORS = [0xffd45e, 0xff8fa3, 0x7fd3e6, 0xa7dd6a], r = seeded(31), motes = Array.from({ length: 26 }, (_, i) => ({ a: r() * 6.28, d: 150 + 170 * r(), h: r(), c: COLORS[i % 4], s: 4 + 7 * r(), v: 0.6 + r() }))
  const TOP = 560; let clock = 0, g = reduced ? 1 : 0, hi = -1, telling: Talk | null = null
  /** 감아 오르는 띠: 앞쪽과 뒤쪽을 나누어 그려 몸을 두른다 */
  const ribbon = (on: Graphics, back: boolean, level: number, glow: number) => {
    on.clear(); if (glow <= 0.01) return
    for (let q = 0; q < 2; q++) { const pts: [number, number, number][] = []; for (let i = 0; i <= 44; i++) { const u = i / 44, a = clock * 5.2 + q * Math.PI + u * 6.6, y = -(level * TOP) + (1 - u) * 190 * (0.4 + level) - 30, w = (150 - 46 * level) * (0.72 + 0.28 * u); pts.push([Math.cos(a) * w, y + Math.sin(a) * 26, Math.sin(a)]) }
      for (let i = 1; i < pts.length; i++) { const [x, y, z] = pts[i], [x0, y0] = pts[i - 1]; if (z < 0 !== back || y > 6) continue; const u = i / 44; on.moveTo(x0, Math.min(4, y0)).lineTo(x, y).stroke({ width: (20 * u + 5) * (back ? 0.7 : 1), color: COLORS[(q * 2 + (i > 22 ? 1 : 0)) % 4], alpha: glow * u * (back ? 0.55 : 0.95), cap: 'round' }) } }
    // 띠가 지나가는 자리의 빛: 두 모습이 만나는 금을 덮는다
    if (!back && level > 0.02 && level < 1) { const y = -level * TOP; const tall = 34 + 46 * Math.max(0, level - 0.5); for (let i = 7; i > 0; i--) on.ellipse(0, y, 62 + 9 * i, tall * (0.25 + 0.2 * i)).fill({ color: i < 3 ? 0xfffbe6 : 0xfff0b8, alpha: 0.2 }) }
    if (!back) for (const m of motes) { const pull = 1 - 0.72 * level, a = m.a + clock * m.v * 1.6, y = -(m.h * 0.9 + 0.1 * Math.sin(clock * 2 + m.a)) * TOP * (0.25 + 0.75 * level); on.circle(Math.cos(a) * m.d * pull, y + Math.sin(a) * 30, m.s * (0.6 + 0.4 * Math.sin(clock * 6 + m.a))).fill({ color: m.c, alpha: glow * 0.9 }) }
  }
  const lookDown = (P: PipRig, on: number) => { if (on <= 0) return; if (on > 0.4) P.act('curious'); moveReach(P, 'l', 860, 1150, on, 1); moveReach(P, 'r', 1066, 1150, on, -1); for (const s of ['l', 'r'] as const) { P.front(`arm-upper-${s}`, true); P.openHand(s, on > 0.5) } P.joint('head').rotation += 0.05 * on; P.eyes(true, 0, 13 * on) }
  const draw = (dt = 0) => {
    if (friend) {
      friend.act(g < SWAP ? 'rest' : g < .72 ? 'wow' : 'joy', c01((g - .72) / .28))
      friend.tick(dt)
    }
    const G0 = growing(g), G = anime ? { ...G0, rise: g < SWAP ? 0 : 1 } : G0, going = g > 0 && g < 1, sec = going && anime ? (g * GROW_MS) / 1000 : -1; up.show(sec - 0.56); veil.show(sec - 0.56); gather.show(sec - 0.06); star.show(sec - (SWAP * GROW_MS) / 1000 + 0.45); const showOld = !reduced && G.rise < 1, showNew = reduced || G.rise > 0
    // 별이 올라올 때 몸을 작게 접고 같은 발자리에서 다시 펼친다.
    const tuck = anime && going && !reduced ? ease(c01((g - 0.36) / 0.14)) * (1 - ease(c01((g - 0.56) / 0.17))) : 0
    old.hold.scale.set(1 - 0.17 * tuck); now.hold.scale.set(1 - 0.17 * tuck)
    old.hold.alpha = now.hold.alpha = anime && going && !reduced ? ease(c01(Math.abs(g - SWAP) / 0.11)) : 1;  old.hold.visible = showOld; now.hold.visible = showNew
    if (showOld) { const o = rest(old.R, clock, reduced); lookDown(old.R, G.gaze); if (G.press > 0.05) { old.R.face('calm'); for (const s of ['l', 'r'] as const) { old.R.joint(`leg-upper-${s}`).rotation += (s === 'l' ? 1 : -1) * 0.14 * G.press; old.R.joint(`leg-lower-${s}`).rotation -= (s === 'l' ? 1 : -1) * 0.2 * G.press } } const v = keepVolume(1 - 0.09 * G.press + 0.05 * G.rise); old.R.view.position.set(o.x * k, anime ? 0 : (o.y + 26 * G.press) * k); old.R.view.scale.set(k * v.sx, k * v.sy) }
    if (showNew) {
      const P = now.R, o = hi >= 0 && hi < 1 ? hello(P, hi, clock) : { ...rest(P, clock, reduced), sx: 1, sy: 1 }
      if (going) { // 띠를 따라 두 팔이 활짝 열리고, 내려앉으며 가라앉는다. 그다음 제 손을 보고 아이를 본다
        const lift = Math.sin(Math.PI * c01((g - 0.4) / 0.28)), land = Math.sin(Math.PI * c01((g - 0.68) / 0.12)), v = keepVolume(1 + 0.09 * lift - 0.1 * land); o.y -= anime ? 0 : 70 * lift - 26 * land; o.sx *= v.sx; o.sy *= v.sy
        for (const [s, d] of [['l', 1], ['r', -1]] as const) { P.front(`arm-upper-${s}`, true); P.joint(`arm-upper-${s}`).rotation = d * 0.86 * G.spread; P.joint(`arm-lower-${s}`).rotation = d * (1.05 + 0.12 * Math.sin(clock * 9 + d)) * G.spread; if (G.spread > 0.4) P.openHand(s, true) } P.joint('head').rotation -= 0.05 * G.spread; if (G.rise < 1 || G.spread > 0.6) P.face('calm'); if (anime && g >= SWAP && g < 0.72) P.act('joy'); else if (!anime && G.rise >= 0.6 && G.spread > 0.2 && g < 0.7) P.act('joy'); lookDown(P, G.own); if (G.own > 0.4) P.act('front'); if (g > 0.9) P.face('happy'); else if (G.own > 0.4) P.face('surprised')
      }
      if (telling && hi < 0) { const on = speaking(telling); P.mouth(on && Math.sin(telling.now() * 15) > -0.15 ? 'mouthOpen' : 'mouthSmile') }
      const big = going ? 1 + (GREW - 1) * arrive((g - 0.52) / 0.2) : GREW; P.view.position.set(o.x * k * big, anime ? 0 : o.y * k * big); P.view.scale.set(k * o.sx * big, k * o.sy * big); shade.scale.set(big)
    }
    // 띠가 지나간 아래는 새 모습, 위는 앞 모습
    const y = -G.rise * TOP; old.cut.clear(); now.cut.clear(); if (showOld && showNew) { old.cut.rect(-420, y - 900, 840, 900).fill(0xffffff); now.cut.rect(-420, y, 840, 900).fill(0xffffff); old.hold.mask = old.cut; now.hold.mask = now.cut } else { old.hold.mask = now.hold.mask = null }
    old.cut.visible = now.cut.visible = showOld && showNew; if (!anime) { ribbon(behind, true, G.rise, going ? G.glow : 0); ribbon(front, false, G.rise, going ? G.glow : 0) }
  }
  draw()
  const greet = (s: number) => { if (reduced) return Promise.resolve(); hi = 0; return tw.run(s, v => { hi = v >= 1 ? -1 : v }, EASE.linear) }
  return {
    urls: [...urls, ...S.urls], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: g > 0 && g < 1 ? motes.length : 0 }), resize: S.resize, destroy() { tw.clear(); S.destroy() }, tick(dt) { clock += dt; tw.advance(dt); draw(dt) },
    hit: { x: X - 150, y: FLOOR - 560, w: 300, h: 590 },
    async enter(sound) { if (reduced) { g = 1; return } sound('lift'); await tw.run(GROW_MS / 1000, v => { const was = g; g = Math.max(0.0001, v); if (was < 0.24 && g >= 0.24) sound('chime'); if (was < 0.7 && g >= 0.7) sound('tap') }, EASE.linear) },
    poke(sound) { if (hi < 0 && g >= 1) { sound('tap'); void greet(0.9) } }, async done(sound) { sound('finish'); await greet(0.9) }, skip() { tw.finish() }, tell(t) { telling = t },
  }
}
