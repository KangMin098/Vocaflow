// apps/web/src/components/kids/papercut/motion/cast/friend-scene.ts
// 친구를 만나는 장면(레벨 마침) — 풀숲 뒤에서 누가 내다본다 → 주인공이 알아차린다 → 친구가 폴짝 나온다 → 서로 인사한다 → 나란히 선다. 잡지 않는다. 친구가 스스로 온다.
// mode 'grow' 는 이미 만난 친구가 자라는 때: 나란히 서 있다가 친구가 한 모습 자란다. 뽑기도 확률도 없고, 몇 남았는지 말하지 않는다.
import type { Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import type { Fit, HitBox } from '../castle/gate-scene'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, groupOf, type Who } from '../grow/cast'
import { ease, hello, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { leap } from '../principles'
import { BUDDY_S, type BuddyAct } from '../rig/buddy-rig'
import { growthNow } from '../grow/growth'
import { animeNow, BUSH_ART, islandOfLevel, islandPlace } from '../world/anime'
import { anyBuddy, moveUrls, type AnyBuddy } from '../rig/sheet-buddy'
import { fx, fxUrl } from '../rig/fx'
import { pipRig } from '../rig/pip-rig'
import { FLOOR, momentStage, speaking, type Backdrop, type Talk } from './moment-stage'

/** 나와서 인사를 마칠 때까지(ms) */
export const FRIEND_MS = 2700
const BUSH = '/kids/papercut/prop-grass.webp', HERO_X = 452, HERO_H = 430, FROM = 1000, TO = 772, /** 자란 친구가 커지는 만큼. 귀가 주인공의 머리 위로 올라가지 않는다 */ GREW = 1.08
export type FriendHandle = SceneHandle & { hit: HitBox; enter: (sound: (n: string) => void) => Promise<void>; /** 누르면 기뻐한다 */ poke: (sound: (n: string) => void) => void; done: (sound: (n: string) => void) => Promise<void>; skip: () => void; /** 친구의 한마디. 말하는 토막에서만 입이 움직인다 */ tell: (t: Talk | null) => void }
/** k 0→1: 내다봄 · 주인공의 알아차림 · 나오는 길 · 인사 */
export function meeting(k: number): { peek: number; notice: number; out: number; hi: number } { const c = (a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a))); return { peek: ease(c(0.02, 0.14)), notice: ease(c(0.17, 0.27)), out: c(0.28, 0.52), hi: c(0.54, 1) } }

export async function buildFriendScene(ctx: SceneContext, input: { hero: Who; friend: AnyBuddy; /** 자란 모습(mode 가 grow 일 때 꼭) */ grown?: AnyBuddy; mode?: 'meet' | 'grow'; /** 친구의 키(주인공 = 1) */ tall?: number; backdrop?: Backdrop; onFit: (f: Fit) => void }): Promise<FriendHandle> {
  const { PIXI, reduced } = ctx, anime = animeNow(input.hero), tw = new Tweens(reduced), mode = input.mode ?? 'meet', tall = input.tall ?? 0.72, bush = input.backdrop?.bush ?? (anime ? BUSH_ART : BUSH), sparks = anime && !reduced ? (mode === 'grow' ? (['growth', 'spark-large'] as const) : (['friend-ring', 'foot-dust'] as const)) : [], urls = [BODY_SHEET, bush, ...sparks.map(fxUrl), input.friend.sheet, ...(input.grown ? [input.grown.sheet] : []), ...(reduced ? [] : moveUrls([input.friend, input.grown])), ...(artSheet(input.hero) ? [artSheet(input.hero)!] : [])]; await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), S = await momentStage(ctx, groupOf(input.hero), input.onFit, input.backdrop, anime ? islandPlace(islandOfLevel(growthNow().levelsDone)) : undefined), kit = makeBodyKit(PIXI, tex(BODY_SHEET)), k = HERO_H / BODY_RIG.height, hero = pipRig(PIXI, BODY_RIG, kit.sprite, HERO_H, input.hero), F = anyBuddy(PIXI, input.friend, tex(input.friend.sheet), HERO_H * tall, reduced)
  const hs = S.shade(HERO_H), fs = S.shade(HERO_H * tall); hs.position.set(HERO_X, FLOOR); S.world.addChild(hs, fs, hero.view, F.view); hero.view.zIndex = 3; const HF = HERO_H * tall, ring = fx(PIXI, 'friend-ring', HF * 1.75), dust = fx(PIXI, 'foot-dust', HF * 1.05), up = fx(PIXI, 'growth', HF * 1.95), star = fx(PIXI, 'spark-large', HF * 2.3); S.world.addChild(ring.view, dust.view, up.view, star.view); up.view.zIndex = 2; up.view.position.set(TO, FLOOR + 4); star.view.zIndex = 9; star.view.position.set(TO, FLOOR - HF * 0.52); dust.view.zIndex = 7; dust.view.position.set(TO, FLOOR + 8)
  F.toward(-1); const floor = new PIXI.Graphics().rect(-200, -900, 1700, 900 + FLOOR + 2).fill(0xffffff); S.world.addChild(floor); floor.visible = false
  const bushes = [[-70, 1.05, 1], [64, 0.92, -1], [2, 1.2, 1]].map(([dx, z, f]) => { const s = new PIXI.Sprite(tex(bush)); s.anchor.set(0.5, 0.96); s.scale.set(((HERO_H * 0.43) / s.texture.height) * z * f, ((HERO_H * 0.43) / s.texture.height) * z); s.position.set(FROM + dx, FLOOR + 14); s.zIndex = 5; s.visible = mode === 'meet'; S.world.addChild(s); return s })
  let clock = 0, m = reduced || mode === 'grow' ? 1 : 0, act: { a: BuddyAct; k: number } = { a: 'rest', k: 0 }, hi = -1, telling: Talk | null = null, bigger = mode === 'grow' && reduced
  if (bigger && input.grown) F.become(input.grown, tex(input.grown.sheet), GREW)
  const draw = (dt: number) => {
    const M = meeting(m), going = m > 0 && m < 1, h = hi >= 0 && hi < 1 ? hello(hero, hi, clock) : { ...rest(hero, clock, reduced), sx: 1, sy: 1 }
    if (hi < 0) { const near = M.out > 0 || m >= 1; hero.turn(0.55 * (going ? M.notice : 1)); hero.joint('head').rotation += 0.05 * M.notice; if (going && M.notice > 0.3 && !near) { hero.act('surprise'); hero.face('oh'); hero.eyes(true, 12, 2) } else if (telling || act.a === 'joy' || act.a === 'grow') hero.face(act.a === 'grow' && act.k < 0.6 ? 'oh' : 'happy') } else {
      hero.turn(0.4)
      if (anime && !reduced && hi < 0.65) {
        hero.act(hi < 0.14 ? 'front' : hi < 0.32 ? 'greet' : 'wave')
        h.y = 0; h.sx = h.sy = 1
      }
    }
    hero.view.position.set(HERO_X + h.x * k, FLOOR + h.y * k); hero.view.scale.set(k * h.sx, k * h.sy)
    // 친구: 숨어 있다가(귀와 눈만) → 던진 공의 길로 나온다
    const L = leap(0.12 + 0.76 * M.out, 0.24, 0.8), x = FROM + (TO - FROM) * ease(M.out), H = HERO_H * tall, hide = H * (0.12 + 0.7 * (1 - M.peek)); F.view.position.set(x, FLOOR + (M.out > 0 ? H * 0.12 * (1 - ease(M.out / 0.3)) : hide) - 130 * L.air); const reveal = act.a === 'grow' && !reduced ? Math.min(1, Math.abs(act.k - 0.5) / 0.19) : 1
    F.view.alpha = ease(reveal); const size = 0.82 + 0.18 * ease(reveal)
    F.view.scale.set(L.sx * size, L.sy * size); F.view.zIndex = M.out > 0.3 ? 6 : 4; const under = mode === 'meet' && !reduced && M.out < 0.35; F.view.mask = under ? floor : null; floor.visible = under; F.view.visible = m > 0 || reduced || mode === 'grow'; F.look(M.out >= 1 ? -5 : -8, 0)
    fs.position.set(x, FLOOR); fs.alpha = M.out > 0.2 ? 1 - 0.5 * L.air : 0; bushes.forEach((b, i) => { b.rotation = (input.backdrop || anime ? 0.35 : 1) * (0.05 * Math.sin(clock * 1.7 + i) + 0.12 * Math.sin(clock * 22) * (going ? Math.max(0, Math.sin(Math.PI * Math.min(1, m / 0.12))) : 0) + 0.3 * (i === 1 ? 1 : -1) * Math.sin(Math.PI * Math.min(1, M.out * 1.6))) })
    const sec = mode === 'grow' && act.a === 'grow' ? act.k * BUDDY_S.grow : -1, met = going && mode === 'meet' ? (m * FRIEND_MS) / 1000 : -1; up.show(sec - BUDDY_S.grow / 2 + 0.62); star.show(sec - BUDDY_S.grow / 2 + 0.42)
    ring.view.position.set(x, FLOOR - H * 0.5 - 130 * L.air); ring.view.zIndex = M.out > 0.3 ? 5.5 : 3.5; ring.show(met - (FRIEND_MS / 1000) * 0.26); dust.show(met - (FRIEND_MS / 1000) * 0.5)
    const talk = speaking(telling); if (telling && act.a === 'rest') F.act('say', 0.5); else if (going && act.a === 'rest' && M.notice > 0 && M.out <= 0.02) F.act('wow', 0.05 + 0.75 * M.notice); else F.act(act.a, act.k); F.tick(dt, talk)
  }
  draw(0)
  const run = (a: Exclude<BuddyAct, 'rest'>, late = 0) => { if (reduced) return Promise.resolve(); act = { a, k: 0.0001 }; return tw.run(BUDDY_S[a], v => { act = v >= 1 ? { a: 'rest', k: 0 } : { a, k: Math.max(0.0001, v) }; if (a === 'grow' && v >= 0.5 && !bigger && input.grown) { bigger = true; F.become(input.grown, tex(input.grown.sheet), GREW) } }, EASE.linear, late) }
  const greet = (s: number, late = 0) => { if (reduced) return Promise.resolve(); return tw.run(s, v => { hi = v >= 1 ? -1 : Math.max(0, v) }, EASE.linear, late) }
  return {
    urls: [...urls, ...S.urls], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: 0 }), resize: S.resize, destroy() { tw.clear(); S.destroy() }, tick(dt) { clock += dt; tw.advance(dt); draw(dt) },
    hit: { x: TO - 150, y: FLOOR - HERO_H * tall - 60, w: 300, h: HERO_H * tall + 90 },
    async enter(sound) {
      if (reduced) { m = 1; return }
      if (mode === 'grow') { sound('chime'); await run('grow'); sound('tap'); await Promise.all([run('joy'), greet(0.9)]); return }
      sound('rustle'); const s = FRIEND_MS / 1000; let out = false; const walk = tw.run(s, v => { m = Math.max(0.0001, v); if (!out && v > 0.29) { out = true; sound('lift') } }, EASE.linear); void run('hello', s * 0.52); void greet(0.95, s * 0.6); await walk; m = 1
    },
    poke(sound) { if (act.a === 'rest' && m >= 1) { sound('tap'); void run('joy') } }, async done(sound) { sound('finish'); await Promise.all([run('joy'), greet(0.9)]) }, skip() { tw.finish() }, tell(t) { telling = t },
  }
}
