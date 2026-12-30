// apps/web/src/components/kids/papercut/motion/world/anime-home.ts
// 새 그림의 살아 있는 홈 — 아이의 배(단계마다 커진다) 위에 주인공과 가장 나중에 만난 친구 둘이 산다. 부르는 쪽은 home-scene 의 약속(HomeHandle) 그대로다.
// 주인공은 두 자리를 오가며 쉬고 · 둘러보고 · 책을 읽고 · 앉는다. 누르면 배운 낱말 하나로 답한다. 재촉하지 않고 세지 않는다.
import type { Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, type Group } from '../grow/cast'
import { growthNow, leadNow } from '../grow/growth'
import { clamp, ease, hello, hump, rest, step } from '../grow/stances'
import type { SceneContext } from '../PixiStage'
import { pipRig, type PipRig } from '../rig/pip-rig'
import type { BuddyAct } from '../rig/buddy-rig'
import { extras } from '../rig/moves/extras'
import { deckAct, habits, habitBeat, knownHabit, habitLabelAt } from './habits'
import { fx, fxUrl } from '../rig/fx'
import { moveUrls, BUDDY_ORDER, sheetArt, sheetBuddy, type SheetArt } from '../rig/sheet-buddy'
import { homePlace, PLACE_H, PLACE_W } from './anime'
import { liveAct, lifeNow } from './home-life'
import type { HomeHandle, HomeSceneInput } from './home-scene'
import { firstKnown, partAt, PART_WORDS, pick, TOUCH_S, type Target } from './home-touch'
import { buildPlace } from './place'

/** 주인공이 오가는 두 자리와 발밑(판의 화소). 키는 판의 높이에 견준 몫 */
export const DECK = { a: 640, b: 1010, y: 1066, hero: 0.345, friends: [[1330, 1010], [1645, 1050]], tall: 0.245 } as const
const at = (x: number, y: number) => () => ({ x, y })
const T = (words: readonly string[], x: number, y: number, rx: number, ry: number): Target => ({ words, at: at(x, y), rx, ry })
/** 배마다 누를 것. 앞의 것부터 찾는다 */
const DECKS: Record<Group, readonly Target[]> = {
  1: [T(['box', 'brown'], 1694, 790, 100, 120), T(['flower', 'red', 'pink'], 1850, 822, 90, 80), T(['ship', 'boat', 'white'], 270, 420, 240, 260), T(['cloud', 'pink', 'white'], 633, 280, 400, 180), T(['ship', 'boat', 'brown'], 1100, 790, 900, 100)],
  2: [T(['sun', 'yellow'], 80, 60, 210, 160), T(['flag', 'red'], 900, 210, 190, 100), T(['lamp', 'light'], 770, 400, 70, 100), T(['window', 'house', 'door'], 230, 530, 250, 330), T(['cloud', 'white'], 1910, 210, 140, 190), T(['ship', 'boat', 'white', 'wind'], 1120, 320, 430, 330), T(['sea', 'water', 'blue'], 1640, 1150, 210, 110)],
  3: [T(['book', 'window', 'house'], 270, 600, 330, 280), T(['flag', 'red'], 1055, 60, 350, 80), T(['star', 'ship', 'boat'], 1644, 230, 360, 230), T(['ship', 'boat', 'white'], 1150, 380, 280, 270), T(['cloud', 'pink'], 460, 170, 250, 140)],
}
const GROUNDS = (g: Group): readonly Target[] => [T(['sky', g === 2 ? 'blue' : 'pink'], PLACE_W / 2, 260, PLACE_W, 500), T(['ship', 'boat', 'walk'], PLACE_W / 2, 1040, PLACE_W, 330)]
/** 가장 나중에 만난 친구(그림이 있는 것만) */
export const metFriends = (levels: number, n: number): SheetArt[] => BUDDY_ORDER.slice(0, Math.max(0, levels)).flatMap(b => sheetArt(b) ?? []).slice(-n).reverse()
/** 오감: 한 바퀴 27초. x 는 두 자리 사이 0~1, go 는 걷는 방향 */
export function stroll(t: number): { u: number; go: -1 | 0 | 1 } { const s = ((t % 27) + 27) % 27; return s < 12 ? { u: 0, go: 0 } : s < 14.2 ? { u: (s - 12) / 2.2, go: 1 } : s < 24.8 ? { u: 1, go: 0 } : { u: 1 - (s - 24.8) / 2.2, go: -1 } }

export async function buildAnimeHome(ctx: SceneContext, input: HomeSceneInput): Promise<HomeHandle> {
  const { PIXI, size, reduced } = ctx, tier = input.tier, who = leadNow(), alone = input.people === 'friends', hero = input.people === true, arts = input.people ? metFriends(growthNow().levelsDone, 2) : [], urls = [...(hero ? [BODY_SHEET, artSheet(who)!] : []), ...arts.map(a => a.sheet), ...(reduced ? [] : moveUrls(arts))]
  const later = arts.flatMap(a => [extras[habits[a.friend].picture], ...(reduced ? [] : [fxUrl(habits[a.friend].fx)])])
  if (input.eagerHabits) urls.push(...later)
  const [, S] = await Promise.all([PIXI.Assets.load(urls), buildPlace(ctx, homePlace(tier), !!input.clear)])
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), time = input.time ?? 'day', weather = input.weather ?? 'clear'
  const shade = (x: number, y: number, r: number) => { const g = new PIXI.Graphics().ellipse(0, 0, r, r * 0.15).fill({ color: 0x5a2c2a, alpha: 0.24 }); g.position.set(x, y); S.on.addChild(g); return g }
  const H = PLACE_H * DECK.hero, kit = hero ? makeBodyKit(PIXI, tex(BODY_SHEET)) : null, P: PipRig | null = kit ? pipRig(PIXI, BODY_RIG, kit.sprite, H, who) : null, k0 = H / BODY_RIG.height, foot = P ? shade(DECK.a, DECK.y, H * 0.22) : null; if (P) { S.on.addChild(P.view); P.view.zIndex = DECK.y }
  const s0 = size(), spot = (i: number) => { if (!alone) return DECK.friends[i]; const p = S.toPlace([0.43, 0.246][i] * s0.w, [0.715, 0.665][i] * s0.h); return [p.x, p.y] as const }
  const pals = arts.map((a, i) => { const [x, y] = spot(i), h = PLACE_H * (alone ? 0.17 : DECK.tall), R = sheetBuddy(PIXI, a, tex(a.sheet), h, reduced); shade(x, y, h * 0.34); R.view.position.set(x, y); R.view.zIndex = y; R.toward(-1); S.on.addChild(R.view); const habit = habits[a.friend], accent = fx(PIXI, habit.fx, h * .93)
    accent.view.zIndex = y + 1
    const page = new PIXI.Sprite(input.eagerHabits ? tex(extras[habit.picture]) : PIXI.Texture.EMPTY)
    page.anchor.set(.5, 590 / 640)
    page.scale.set(h / (alone ? 328 : 376))
    page.position.set(x, y)
    page.zIndex = y
    page.visible = false
    S.on.addChild(page)
    accent.view.position.set(x, y - h * (habit.fx === 'spark-small' ? .88 : .08))
    const label = new PIXI.Text({ text: habit.word, style: { fontSize: 52, fontFamily: 'Andika, sans-serif', fontWeight: 'bold', fill: 0x382b24, stroke: { color: 0xfff6e6, width: 12 } } })
    label.anchor.set(.5, 1)
    label.position.set(x, y - h * (reduced ? 1.62 : 1.18))
    label.visible = false
    label.zIndex = 9000
    S.on.addChild(accent.view, label)
    return { R, page, x, y, h, i, name: a.friend, accent, label, knows: (() => false) as (word: string) => boolean, started: -10, act: 'rest' as BuddyAct, k: 0, len: 1 } })
  const burst = new PIXI.Graphics(); burst.zIndex = 8000; S.on.addChild(burst); let clock = 0, hit: { x: number; y: number; at: number; person: number; part: 'head' | 'hand' | 'foot' } | null = null, x = DECK.a as number; const ends = () => !hit || clock - hit.at > TOUCH_S, targets = [...DECKS[tier], ...GROUNDS(tier)]
  const live = (t: number, calm: number, dt: number) => {
    const touched = ends() ? null : hit, u = touched ? (clock - touched.at) / TOUCH_S : 1, w = reduced ? { u: 0, go: 0 as const } : stroll(t); x = DECK.a + (DECK.b - DECK.a) * (w.go ? w.u : w.u)
    if (P && foot) {
      const l = lifeNow(t, 0, time, weather, pals.length > 0); P.reset(); P.act(null); let q: { x: number; y: number; sx?: number; sy?: number }
      if (w.go && !touched) { q = step(P, Math.floor(t * 11) % 8); P.turn(0.9 * w.go) }
      else if (touched) { q = touched.person === 0 && touched.part === 'hand' ? hello(P, clamp(u), t) : rest(P, t, reduced); if (touched.person === 0) { if (touched.part === 'head') { P.joint('head').rotation += 0.17 * Math.sin(u * 4 * Math.PI); P.face('happy') } else if (touched.part === 'foot') { q.y -= 60 * hump(clamp(u / 0.4)); P.face('happy') } } else { const d = touched.x < x ? -1 : 1; P.turn(0.9 * d); P.act('point'); P.face('happy') } }
      else { q = liveAct(P, l.act, l.k, t, pals.length ? 1 : 0); if (l.act === 'own' && l.k > 0.04 && l.k < 0.96) P.act(l.k > 0.5 && l.k < 0.58 ? 'page-turn' : 'read'); if (l.act === 'yawn' && l.k > 0.16 && l.k < 0.88) P.act('sleepy') }
      if (!w.go && !touched && calm > .6 && !reduced) {
        const beat = deckAct(t), a = beat.name, k = beat.k
        if (beat.active) {
          q = rest(P, t)
          if (a === 'stretch') { P.act('joy'); P.joint('head').rotation -= .1 * Math.sin(k * Math.PI) }
          else if (a === 'read') P.act(k < .24 ? 'carry' : k > .42 && k < .64 ? 'page-turn' : 'read')
          else if (a === 'wave') { P.turn(.7); P.act('wave') }
          else if (a === 'sea') { P.eyes(true, -5, -3); P.turn(-.72); P.act('think') }
          else if (a === 'bag') { P.act('carry'); P.eyes(true, 0, 5) }
          else if (a === 'yawn') { P.act('sleepy'); P.mouth('mouthOpen') }
          else if (a === 'nap') P.act(k < .68 ? 'sleepy' : 'surprise')
          else P.act('look-back')
        }
      }
      P.view.position.set(x + q.x * k0, DECK.y + q.y * k0); P.view.scale.set(k0 * (q.sx ?? 1), k0 * (q.sy ?? 1)); foot.x = x
    }
    for (const b of pals) {
      if (b.act !== 'rest') { b.k += dt / b.len; if (b.k >= 1) { b.act = 'rest'; b.k = 0 } }
      else if (!reduced && calm > 0.6) { const c = (t + b.i * 5.5) % 11; if (c < 1 / 45) { b.act = Math.floor(t / 11) % 2 ? 'hello' : 'joy'; b.k = 0.001; b.len = 1.3 } }
      const elapsed = clock - b.started, beat = habitBeat(b.name, elapsed)
      const acting = elapsed < 2.45 && !reduced
      b.page.visible = b.page.texture !== PIXI.Texture.EMPTY && (reduced ? elapsed >= 0 && elapsed < 1.6 : elapsed >= .32 && elapsed < 2.27)
      b.R.view.visible = !b.page.visible
      b.page.y = b.y - (acting ? beat.lift * b.h * .35 : 0)
      b.page.rotation = acting ? beat.tilt * .45 : 0
      b.R.motion(null)
      b.R.view.position.set(b.x, b.y - (acting ? beat.lift * b.h : 0))
      b.R.view.rotation = acting ? beat.tilt : 0
      b.accent.show(acting && PIXI.Assets.cache.has(fxUrl(habits[b.name].fx)) ? beat.frame : -1)
      const word = habitLabelAt(elapsed,reduced) && knownHabit(b.name,b.knows)
      if (word && !b.label.visible) input.onHabit?.(word)
      b.label.visible = !!word
      b.R.look(P ? (x < b.x ? -6 : 6) : 0, 0); b.R.act(acting ? beat.act : b.act, acting ? beat.k : b.k); b.R.tick(dt)
    }
    S.look(P ? ((x - DECK.a) / (DECK.b - DECK.a) - 0.5) * 0.9 : 0.4 * Math.sin(t * 0.12))
    burst.clear(); if (touched && touched.person < 0 && !reduced) { const e = clamp(u / 0.55), a = 1 - ease((u - 0.3) / 0.3); if (a > 0) for (let i = 0; i < 9; i++) { const c = (i / 9) * Math.PI * 2 + 0.3, d = 30 + 130 * ease(e), r = 11 * (1 - 0.5 * e), X = touched.x + Math.cos(c) * d, Y = touched.y + Math.sin(c) * d; burst.star(X, Y, 4, r * 1.7, r * 0.6, c).fill({ color: [0xffe39a, 0xffffff, 0xffc4a8][i % 3], alpha: a }) } }
  }
  const touch: HomeHandle['touch'] = (sx, sy, knows) => {
    if (!ends()) return null; const p = S.toPlace(sx, sy), out = (word: string | null, X: number, Y: number) => { const o = S.toScreen(X, Y); return { word, x: o.x, y: o.y } }
    if (P) { const rel = (DECK.y - p.y) / H; if (rel > -0.05 && rel < 1.1 && Math.abs(p.x - x) < H * 0.34) { const part = partAt(rel, P.stage()), word = firstKnown(PART_WORDS[part], knows); hit = { x, y: p.y, at: clock, person: 0, part: word ? part : 'hand' }; return out(word, x, DECK.y - H * 1.12) } }
    for (const b of pals) if (Math.abs(p.x - b.x) < b.h * 0.6 && p.y < b.y + 30 && p.y > b.y - b.h * 1.2) { for (const other of pals) other.started = -10; b.knows = knows; b.label.visible = false; b.started = clock; b.act = 'rest'; b.k = 0; return out(null, b.x, b.y - b.h) }
    const got = pick(targets, p.x, p.y, knows); if (!got) return null; hit = { x: p.x, y: p.y, at: clock, person: -1, part: 'hand' }; const s = S.toScreen(p.x, p.y); return { word: got.word, x: s.x, y: s.y - 34 < 90 ? s.y + 100 : s.y - 34 }
  }
  const tick = (dt: number, now: number) => { clock += dt; const calm = ambientScale(input.listening?.() ?? false, reduced); S.tick(now, calm); live(reduced ? 0 : now, calm, dt) }; tick(0, 0)
  // 첫 화면에 없는 버릇 그림과 효과는 그린 뒤 받는다. 늦거나 실패하면 기본 자세를 유지한다.
  let gone = false
  const warm = !input.eagerHabits && pals.length ? requestAnimationFrame(() => {
    if (gone) return
    for (const b of pals) {
      const habit = habits[b.name]
      void PIXI.Assets.load<Texture>(extras[habit.picture]).then(texture => {
        if (!gone && !b.page.destroyed) b.page.texture = texture
      }).catch(() => undefined)
      if (!reduced) void PIXI.Assets.load(fxUrl(habit.fx)).catch(() => undefined)
    }
  }) : null
  return { urls: [...urls, ...S.urls], tick, touch, resize: (w, h) => S.resize(w, h), shed: S.shed, ambient: ['light', 'hero'], probe: () => ({ ambientScale: ambientScale(input.listening?.() ?? false, reduced), particles: S.motes() }), destroy() { gone = true; if (warm !== null) cancelAnimationFrame(warm); P?.view.destroy({ children: true }); for (const b of pals) b.R.view.destroy({ children: true }) } }
}
