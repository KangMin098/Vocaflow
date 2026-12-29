// apps/web/src/components/kids/papercut/motion/harbor/harbor-scene.ts
// 항구 장면(단계 3) — 섬 여섯을 마친 바다. 주제의 배 열이 나루에 닿아 있고, 누른 배가 앞으로 나온다. 책장과 표지는 DOM 이 그린다.
import type { Container, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage, type Fit, type HitBox } from '../castle/gate-scene'
import { ambientScale, seeded } from '../core'
import { artSheet, BODY_SHEET } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { ease, moveArm, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'
import { EASE, Tweens } from '../castle/tweens'
import { airNow, fallOf, gradeOf, isDark, orbOf, soften } from '../world/air'
import { animeNow } from '../world/anime'
import { oneSheet } from '../world/ground'
import { liveAct, lifeNow } from '../world/home-life'
import { seaArt } from '../world/sea-art'
import { berths, HULLS, type HarborTheme } from './plan'

export type HarborHandle = SceneHandle & { hits: { id: string; box: HitBox }[]; /** 고른 배가 앞으로 나온다. null 이면 제자리로 */ open: (id: string | null) => Promise<void> }
const LAND = 716

export async function buildHarborScene(ctx: SceneContext, input: { themes: readonly HarborTheme[]; onFit: (f: Fit) => void; listening?: () => boolean; base?: string }): Promise<HarborHandle> {
  const { PIXI, root, size, reduced } = ctx, B = input.base ?? '/kids/papercut', w = (n: string) => `${B}/world/${n}.webp`, sea = seaArt(w('sea-bg'), 3), U = { hull: w('harbor-hull'), sail: w('harbor-sail'), pier: w('harbor-pier'), lamp: w('prop-lamp') }, me = leadNow(), air = airNow(), g = gradeOf(air)
  const fresh = animeNow(me), SEA_ = '/kids/papercut/anime/bg/open-sea.webp', DECK_ = '/kids/papercut/anime/bg/stage-room.webp', pictures = [...new Set(input.themes.map(t => t.picture))], BOATS = ['a', 'b', 'c'].map(n => `/kids/papercut/anime/item/prop-sailboat-${n}.webp`), LAMP_ = '/kids/papercut/anime/item/prop-lantern.webp', urls = [...(fresh ? [SEA_, DECK_, ...BOATS, LAMP_] : []), sea.bg!, ...sea.waves!, ...sea.extra, ...Object.values(U), BODY_SHEET, ...(artSheet(me) ? [artSheet(me)!] : [])]; await PIXI.Assets.load(urls)
  // 돛 그림 하나가 없어도 항구는 선다
  const got = new Map((await Promise.all(pictures.map(async u => [u, await PIXI.Assets.load<Texture>(u).catch(() => null)] as const))).filter(q => q[1]) as [string, Texture][])
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(41), bg = new PIXI.Container(), paint = new PIXI.Sprite(tex(fresh ? SEA_ : sea.bg!)); /* 물끝이 원점 */ paint.anchor.set(0.5, fresh ? 806 / 1280 : 400 / 900); if (fresh) paint.scale.set(1500 / 2048); bg.addChild(paint)
  const world = new PIXI.Container(), layer = () => { const c = new PIXI.Container(); world.addChild(c); return c }, sky = layer(), back = layer(), mid = layer(), front = layer(), land = layer()
  root.addChild(bg, world); const flat = oneSheet(ctx, [bg]), fall = fallOf(ctx, reduced ? 'clear' : air.weather, 0.7); root.addChild(fall.view)
  const orb = orbOf(PIXI, tex(sea.light!), air, { x: 1070, y: 130, w: 1500, h: 260 }); sky.addChild(orb.view)
  const strip = (u: string, y: number, k: number, h = tex(u).height * k) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: 3600, height: h }); t.tileScale.set(k); t.position.set(-1160, y); return t }
  const isles = strip(sea.far!, 402 - 170 * 0.86, 0.86); isles.alpha = 0.92; sky.addChild(isles)
  const w1 = strip(sea.waves![0], 478, 1, 148), w2 = strip(sea.waves![1], 622, 1, 148); w1.tilePosition.y = w2.tilePosition.y = -1; mid.addChild(w1); front.addChild(w2, new PIXI.Graphics().rect(-1160, 764, 3600, 1400).fill(0x14606e))
  if (fresh) { isles.visible = orb.view.visible = w1.visible = w2.visible = false; for (const c of front.children) if (c !== w2) c.visible = false }
  if (!fresh) bg.tint = isles.tint = w1.tint = w2.tint = g
  // ── 배: 뒤 줄은 앞 물결의 뒤, 앞 줄은 그 앞 ──
  const spots = berths(input.themes.length)
  const boats = input.themes.map((t, i) => {
    const s = spots[i], hull = new PIXI.Sprite(tex(U.hull)), rig = new PIXI.Sprite(tex(U.sail)), box = new PIXI.Container(), tilt = new PIXI.Container(), pic = got.get(t.picture), shade = new PIXI.Graphics().ellipse(0, 4, 150, 14).fill({ color: 0x0c3f52, alpha: 0.32 })
    hull.anchor.set(0.5, 0.8); hull.tint = HULLS[i % HULLS.length]; rig.anchor.set(0.5, 1); rig.position.set(0, -76); tilt.addChild(rig); /* 새 그림의 배는 돛까지 한 장이다 */ const whole = fresh ? new PIXI.Sprite(tex(BOATS[i % 3])) : null; if (whole) { hull.visible = rig.visible = false; whole.anchor.set(0.5, 0.93); whole.scale.set(400 / whole.texture.width); tilt.addChild(whole) }
    if (pic) { const p = new PIXI.Sprite(pic); p.anchor.set(0.5); p.scale.set((whole ? 128 : 168) / Math.max(pic.width, pic.height)); p.position.set(whole ? -34 : 0, whole ? -186 : -76 - 170); tilt.addChild(p) }
    tilt.addChild(hull); box.addChild(shade, tilt); box.position.set(s.x, s.y); box.scale.set(s.k); box.tint = fresh ? 0xffffff : soften(g, 0.35); (s.y > 540 ? front : back).addChildAt(box, 0)
    if (isDark(air.time)) { const glow = new PIXI.Sprite(tex(sea.light!)); glow.anchor.set(0.5); glow.blendMode = 'add'; glow.tint = 0xffc061; glow.alpha = 0.5; glow.scale.set(420 / glow.texture.width); glow.position.set(0, -230); tilt.addChild(glow) }
    return { t, s, box, tilt, out: 0, p: rnd() * 6 }
  })
  front.setChildIndex(w2, 0) // 앞 물결은 앞 줄 배의 뒤
  world.setChildIndex(back, world.getChildIndex(mid)); const foam = strip(sea.waves![1], 668, 1, 148); foam.tint = g; foam.tilePosition.set(300, -1); land.addChild(foam); foam.visible = !fresh
  // ── 나루와 주인공 ──
  const pier = fresh ? new PIXI.TilingSprite({ texture: new PIXI.Texture({ source: tex(DECK_).source, frame: new PIXI.Rectangle(0, 592, 1500, 308) }), width: 4500, height: 308 }) : new PIXI.TilingSprite({ texture: tex(U.pier), width: 4500, height: 260 }); pier.position.set(-1610, 640); if (fresh) land.addChild(new PIXI.Graphics().rect(-1610, 940, 4500, 1400).fill(0x9a5528)); else pier.tint = soften(g, 0.6); land.addChild(pier)
  for (const x of [330, 1236]) { const l = new PIXI.Sprite(tex(fresh ? LAMP_ : U.lamp)); l.anchor.set(0.5, 0.97); l.scale.set(fresh ? 150 / l.texture.height : 0.44); l.position.set(x, 716); l.tint = soften(g, 0.4); land.addChild(l); if (isDark(air.time)) { const o = new PIXI.Sprite(tex(sea.light!)); o.anchor.set(0.5); o.blendMode = 'add'; o.tint = 0xffb347; o.scale.set(260 / o.texture.width); o.position.set(x, 716 - 122); land.addChild(o) } }
  const kit = makeBodyKit(PIXI, tex(BODY_SHEET)), h = 262, P = pipRig(PIXI, BODY_RIG, kit.sprite, h, me), k0 = h / BODY_RIG.height, feet = { x: 168, y: LAND + 6 }; land.addChild(new PIXI.Graphics().ellipse(feet.x, feet.y, 62, 9).fill({ color: 0x3a2028, alpha: 0.3 }), P.view)
  let clock = 0, chosen: (typeof boats)[number] | null = null, point = 0, view = { w: 1, h: 1 }
  const relayout = (W: number, H: number) => { view = { w: W, h: H }; const f = fitStage(W, H); world.scale.set(f.scale); world.position.set(f.x, f.y); bg.scale.set(Math.max(W / 1500, H / 900, f.scale * 1.02)); bg.position.set(W / 2, f.y + 400 * f.scale); const z = bg.scale.x; if (bg.y - 400 * z > 0) bg.scale.set(z * (bg.y / (400 * z))); flat.print(W, H); input.onFit(f) }
  const s0 = size(); relayout(s0.w, s0.h)
  const place = (b: (typeof boats)[number]) => { const e = b.out, a = reduced ? 0 : ambientScale(input.listening?.() ?? false, reduced), bob = Math.sin(clock * 1.25 + b.p) * 5 * a; b.box.position.set(b.s.x + (640 - b.s.x) * e, b.s.y + (560 - b.s.y) * e + bob); b.box.scale.set(b.s.k * (1 + 0.55 * e)); b.tilt.rotation = Math.sin(clock * 1.05 + b.p + 0.8) * 0.032 * a + 0.05 * Math.sin(e * Math.PI) * (b.s.x < 640 ? 1 : -1); b.box.alpha = chosen && b !== chosen ? 1 - 0.45 * chosen.out : 1 }
  const tick = (dt: number) => {
    clock += dt; tw.advance(dt); const t = reduced ? 0 : clock, a = reduced ? 0 : 1; orb.tick(t); fall.tick(t, view.w, view.h); isles.tilePosition.x = -t * 1.5; w1.tilePosition.x = -t * 11 * a; w2.tilePosition.x = t * 15 * a; foam.tilePosition.x = 300 - t * 22 * a; w1.y = 478 + Math.sin(t * 1.1) * 3; w2.y = 622 + Math.sin(t * 1.1 + 1.6) * 3
    boats.forEach(place); P.reset(); const l = lifeNow(t, 0, air.time, air.weather, false), q = { sx: 1, sy: 1, ...(chosen ? rest(P, t, reduced) : liveAct(P, l.act === 'sit' ? 'look' : l.act, l.k, t)) }
    if (point > 0) { P.turn(0.8 * point); P.front('arm-upper-r', true); moveArm(P, 'r', -1.35, -0.12, point); P.hand('r', point > 0.4 ? 'point' : null); P.face('happy') }
    P.view.position.set(feet.x + q.x * k0, feet.y + q.y * k0); P.view.scale.set(k0 * (q.sx ?? 1), k0 * (q.sy ?? 1))
  }
  tick(0)
  return {
    urls: [...urls, ...got.keys()], tick, resize: relayout, shed: f => { if (f === 'particles') fall.thin() }, ambient: ['wave', 'boat', 'lead'], probe: () => ({ ambientScale: ambientScale(input.listening?.() ?? false, reduced), particles: fall.count() }), destroy() { tw.clear(); flat.clear(); fall.destroy() },
    hits: boats.map(b => ({ id: b.t.id, box: { x: b.s.x - 175 * b.s.k, y: b.s.y - 410 * b.s.k, w: 350 * b.s.k, h: 440 * b.s.k } })),
    async open(id) {
      const next = boats.find(b => b.t.id === id) ?? null, was = chosen
      if (was && was !== next) { await tw.run(0.32, k => { was.out = Math.min(was.out, 1 - ease(k)); if (!next) point = Math.min(point, 1 - k) }, EASE.linear); chosen = null }
      if (next) { chosen = next; const lane = next.box.parent as Container; lane.addChild(next.box); await tw.run(0.5, k => { next.out = Math.max(next.out, ease(k)); point = Math.max(point, ease(k * 2)) }, EASE.linear) }
    },
  }
}
