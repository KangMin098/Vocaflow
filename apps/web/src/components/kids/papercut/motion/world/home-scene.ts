// apps/web/src/components/kids/papercut/motion/world/home-scene.ts
// 홈의 배경 — 단계 2(겹과 또렷한 그림자, 움직이는 소품)와 단계 3(재질, 빛 두 겹, 날씨와 하루의 때). 단계 1 은 지금 홈 그대로다.
// 누르는 것과 글은 부모(DOM)가 그린다. 여기의 움직임은 모두 배경의 결이라 아이가 기다릴 것이 없다. 그림은 scripts/play-world/grow/make_home.py 가 짓는다.
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { ambientScale, seeded, type Feature } from '../core'
import { isCut } from '../cuts'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { pipRig } from '../rig/pip-rig'
import { clamp, ease, hump, moveArm } from '../grow/stances'
import { liveAct, lifeNow } from './home-life'
import { firstKnown, landTargets, MARK_WORDS, partAt, PART_WORDS, pick, TOUCH_S, type Knows, type Part, type Target } from './home-touch'
import { artSheet, groupOf } from '../grow/cast'
import { animeNow } from './anime'
import { buildAnimeHome } from './anime-home'
import { companions, leadNow } from '../grow/growth'
import { dimmed, HOME, LAMPS, LIGHTS, MARKS, scaleAt, WEATHER_LIGHT, type HomeTime, type HomeWeather } from './home-plan'

/** touch: 화면의 한 점을 눌렀을 때. 아는 낱말로 답할 수 있으면 그것이 움직이고 낱말과 글이 뜰 자리(화면 좌표)를 돌려준다 */
export type HomeHandle = SceneHandle & { touch: (sx: number, sy: number, knows: Knows) => { word: string | null; x: number; y: number } | null }
export type HomeSceneInput = { /** 오프라인 프레임 렌더만 사용 */ eagerHabits?: boolean; onHabit?: (word: string) => void;  /** 1 은 지금 홈의 그림 세 장 위에 주인공만 산다 */ tier: 1 | 2 | 3; marks: number; time?: HomeTime; weather?: HomeWeather; /** 주인공과 곁 친구를 길에 세운다. 'friends' = 곁 친구만, 멈춘 주인공 · 돌 · 책 · 이름표와 겹치지 않는 언덕에(홈의 주인공 자리를 DOM 이 그릴 때) */ people?: boolean | 'friends'; /** 다른 장면의 뒤에 깔 때: 앞마당의 소품을 치운다 */ clear?: boolean; /** 소리를 듣는 동안이면 true — 배경 움직임이 줄어든다 */ listening?: () => boolean; base?: string }
/** 곁 친구만 설 때의 발 자리(화면의 가로 · 세로 비율)와 키(화면 높이의 비율). 홈의 DOM: 주인공 0.05~0.30 · 첫 돌 0.33 아래 0.68~ · 나무집 · 놀이터 0.36~0.62 위 ~0.56 · 책 0.78~ */
export const FRIENDS_AT = [[0.43, 0.715], [0.36, 0.665]] as const, FRIENDS_TALL = 0.148
const TAU = Math.PI * 2, wrap = (v: number, a: number, b: number) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a))

export async function buildHomeScene(ctx: SceneContext, input: HomeSceneInput): Promise<HomeHandle> {
  if (animeNow()) return buildAnimeHome(ctx, input) // 새 주인공은 새 배 위에 산다
  const { PIXI, root, size, reduced } = ctx, { tier } = input, B = input.base ?? '/kids/papercut', w = (n: string) => `${B}/world/${n}.webp`, p = (n: string) => `${B}/${n}.webp`
  const base = tier === 1, time = tier === 3 ? input.time ?? 'day' : 'evening', weather = tier === 3 ? input.weather ?? 'clear' : 'clear', L = LIGHTS[time], WL = WEATHER_LIGHT[weather], marks = Math.min(MARKS.length, Math.max(0, base ? 0 : input.marks)), bare = base || !!input.clear
  const aside = input.people === 'friends', people = input.people ? [...(aside ? [] : [leadNow()]), ...companions()] : []
  const U = { sky: base ? p('home1-far') : w(tier === 3 ? 'home3-paper' : 'home2-sky'), back: w(tier === 3 ? 'home3-back' : 'home2-back'), mid: base ? p('home1-mid') : w(tier === 3 ? 'home3-mid' : 'home2-mid'), front: base ? p('home1-front') : w('home2-front'), light: w('light'), boat: w('prop-boat'), pin: w('prop-pinwheel'), sails: w('mark-sails'), ca: p('map-cloud-a'), cb: p('map-cloud-b'), cc: p('map-cloud-c'), gull: p('prop-gull'), fly: p('prop-butterfly') }
  const extra = [1, 2, 3, 4].map(i => w(`prop-flag-${i}`)), mark = Array.from({ length: marks }, (_, i) => w(`mark-${i + 1}`)), lit = tier === 3 ? [w('home3-key'), w('home3-cool'), w('prop-lamp')] : [], bodies = people.length ? [p('body/body-atlas'), ...people.flatMap(x => artSheet(x) ?? [])] : []
  const urls = [...Object.values(U), ...extra, ...mark, ...lit, ...bodies]; await PIXI.Assets.load(urls)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), rnd = seeded(17)
  const sp = (u: string, ax = 0.5, ay = 0.5) => { const s = new PIXI.Sprite(tex(u)); s.anchor.set(ax, ay); return s }
  /** 화면을 덮는 겹에서 비었거나 가려진 띠는 그리지 않는다(y0~y1 만) */
  const slice = (s: Sprite, y0: number, y1: number) => { const t = s.texture, k = t.height / HOME.h; s.texture = new PIXI.Texture({ source: t.source, frame: new PIXI.Rectangle(0, y0 * k, t.width, (y1 - y0) * k) }); s.width = HOME.w; s.height = y1 - y0; s.y = y0; return s }
  const full = (u: string) => { const s = sp(u, 0, 0); s.width = HOME.w; s.height = HOME.h; return s }
  const world = new PIXI.Container(); root.addChild(world)
  /** 움직이지 않는 겹들을 한 장으로 합친다(화면을 덮는 겹이 그리는 값의 거의 전부다) */
  const baked: Texture[] = [], bake = (...ls: Container[]) => { const box = new PIXI.Container(); box.addChild(...ls); const t = ctx.app.renderer.generateTexture({ target: box, frame: new PIXI.Rectangle(0, 0, HOME.w, HOME.h), resolution: 1 }); baked.push(t); box.destroy({ children: true }); return new PIXI.Sprite(t) }
  const dimmer = isCut('glow') // 빛을 한 겹만
  const glow = (to: Container, x: number, y: number, r: number, c: number, a: number, ry = r) => { const s = sp(U.light); s.position.set(x, y); s.width = r * 2; s.height = ry * 2; s.tint = c; s.alpha = a; s.blendMode = 'add'; to.addChild(s); return s }

  // ── 하늘과 바다 ──
  const sky = new PIXI.Container(); world.addChild(sky)
  if (tier === 3) {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512; const c = cv.getContext('2d')!, H = (HOME.horizon / HOME.h) * 512
    const a = c.createLinearGradient(0, 0, 0, H); L.sky.forEach((v, i) => a.addColorStop([0, 0.62, 1][i], v)); c.fillStyle = a; c.fillRect(0, 0, 4, H)
    const b = c.createLinearGradient(0, H, 0, 512); L.sea.forEach((v, i) => b.addColorStop(i, v)); c.fillStyle = b; c.fillRect(0, H, 4, 512 - H)
    const s = new PIXI.Sprite(PIXI.Texture.from(cv)); s.width = HOME.w; s.height = HOME.h; const paper = full(U.sky); paper.blendMode = 'multiply'; const strip = s.texture; sky.addChild(slice(bake(s, paper), 0, 640)); strip.destroy(true)
  } else sky.addChild(slice(full(U.sky), 0, 640))
  const stars = Array.from({ length: L.star && tier === 3 ? 46 : 0 }, (_, i) => { const r = 1.6 + rnd() * 3.2, g = new PIXI.Graphics(), pts: number[] = []; for (let k = 0; k < 8; k++) { const q = (k * TAU) / 8, m = k % 2 ? r * 0.8 : r * 2.1; pts.push(Math.cos(q) * m, Math.sin(q) * m) } g.poly(pts).fill(i % 5 ? 0xfff6d8 : 0xbfd6ff); g.position.set(rnd() * HOME.w, 20 + rnd() * 270); sky.addChild(g); return { g, p: rnd() * TAU, f: 0.7 + rnd() * 1.4 } })
  const orb = new PIXI.Container()
  if (tier === 3) {
    glow(sky, L.orb.x, L.orb.y, L.orb.kind === 'sun' ? 330 : 240, L.orb.kind === 'sun' ? 0xffd890 : 0xaec8ff, 0.62 * L.orb.glow * (1 - WL.veil))
    const R = L.orb.kind === 'sun' ? 58 : 50, disc = new PIXI.Graphics()
    if (L.orb.kind === 'sun') { const ray: number[] = []; for (let k = 0; k < 32; k++) { const q = (k * TAU) / 32, m = k % 2 ? R + 8 : R + 26; ray.push(Math.cos(q) * m, Math.sin(q) * m) } disc.poly(ray).fill(0xffc655).circle(3, 5, R + 1).fill({ color: 0xa8600c, alpha: 0.25 }).circle(0, 0, R).fill(0xffe08a) }
    else disc.circle(4, 6, R + 1).fill({ color: 0x0a1030, alpha: 0.4 }).circle(0, 0, R).fill(0xfff3d2).circle(-16, -12, 11).fill({ color: 0xd9c9a6, alpha: 0.7 }).circle(14, 10, 15).fill({ color: 0xd9c9a6, alpha: 0.6 }).circle(-8, 24, 7).fill({ color: 0xd9c9a6, alpha: 0.6 })
    orb.addChild(disc); orb.alpha = 1 - Math.min(1, WL.veil * 1.9); orb.position.set(L.orb.x, L.orb.y); sky.addChild(orb)
    // 바다에 비친 빛 길
    for (let i = 0; i < 9; i += dimmer ? 3 : 1) { const g = glow(sky, L.orb.x + (i % 2 ? 18 : -14), HOME.horizon + 12 + i * i * 2.6, 70 + i * 16, L.orb.kind === 'sun' ? 0xffe0a4 : 0xc8dcff, 0.5 * L.orb.glow * (1 - WL.veil), 5 + i * 0.8); g.label = 'shine' }
  }
  const shine = sky.children.filter(c => c.label === 'shine')
  const clouds = (base ? [] : [[U.ca, 250, 118, 0.62, 5], [U.cb, 760, 116, 0.44, 8], [U.cc, 1230, 186, 0.52, 6.5], ...(tier === 3 ? [[U.ca, 1480, 250, 0.34, 4], [U.cb, 520, 232, 0.32, 3.4]] : [])]).map(([u, x, y, k, v]) => {
    const c = new PIXI.Container(), t = tex(u as string), k_ = (k as number) * (420 / t.width), sh = sp(u as string), s = sp(u as string); sh.position.set(9 / k_ * (k as number), 14 / k_ * (k as number)); sh.tint = 0x4a3a66; sh.alpha = 0.24; s.tint = tier === 3 ? dimmed(time === 'night' ? 0x8fa0d6 : time === 'evening' ? 0xffd2c0 : 0xffffff, WL.dim) : 0xffffff; c.addChild(sh, s); c.scale.set(k_); c.position.set(x as number, y as number); sky.addChild(c); return { c, x: x as number, v: v as number }
  })
  const veil = new PIXI.Graphics().rect(0, 0, HOME.w, HOME.h).fill(weather === 'snow' ? 0xdfe8f4 : 0x7f8fae); veil.alpha = WL.veil; if (WL.veil) sky.addChild(veil)

  // ── 먼 언덕과 마친 섬의 상징물 ──
  const tint = (c: number) => (tier === 3 ? dimmed(c, WL.dim) : 0xffffff), back = slice(full(U.back), tier === 3 ? 206 : 338, 620); back.tint = tint(L.back); world.addChild(back)
  const far = new PIXI.Container(); world.addChild(far); let sails: Sprite | null = null
  const markC: Container[] = []
  mark.forEach((u, i) => {
    const m = MARKS[i], s = sp(u, 0.5, 1), k = m.h / s.texture.height, c = new PIXI.Container(); c.position.set(m.x, m.y); c.scale.set(k)
    // 또렷한 그림자 한 겹: 같은 꼴을 오른쪽 아래로 밀어 눕힌다
    const sh = sp(u, 0.5, 1); sh.tint = 0x1d3a3c; sh.alpha = tier === 3 ? 0.22 : 0.3; sh.position.set(13, 7); c.addChild(sh, s); s.tint = tint(tier === 3 ? L.back : 0xffffff)
    if (i === 3) { sails = sp(U.sails); sails.tint = s.tint; sails.position.set((0.6169 - 0.5) * s.texture.width, -s.texture.height * (1 - 0.1763)); sails.scale.set(1.5); if (L.lamp && tier === 3) c.addChild(sails); else { sails.position.set(m.x + sails.x * k, m.y + sails.y * k); sails.scale.set(1.5 * k) } }
    if (tier === 3 && L.lamp) glow(c, 0, -s.texture.height * 0.3, 150, 0xffb648, 0.32 * L.lamp)
    far.addChild(c); markC.push(c)
  })
  // 등불이 없는 때는 먼 언덕과 상징물도 한 장이다(도는 날개만 따로)
  if (base) { back.visible = false } else if (!(tier === 3 && L.lamp)) { const flat = slice(bake(back, far), tier === 3 ? 206 : 60, 620); world.addChild(flat); if (sails) world.addChild(sails) }
  const mist = Array.from({ length: tier === 3 ? 4 : 0 }, (_, i) => { const s = sp(U.light); s.position.set(200 + i * 420, 430 + (i % 2) * 34); s.width = 900; s.height = 130; s.tint = time === 'night' ? 0x9db4e6 : 0xfff4e4; s.alpha = L.mist * 0.7; world.addChild(s); return { s, x: 200 + i * 420, v: i % 2 ? 7 : -5 } })

  // ── 땅 ──
  const mid = full(U.mid); mid.tint = tint(L.ground); const land: Container[] = [mid]
  if (tier === 3) { const k = full(w('home3-key')), c = full(w('home3-cool')); c.tint = L.cool[0]; c.alpha = L.cool[1]; k.tint = L.key[0]; k.alpha = L.key[1] * WL.key; k.blendMode = 'add'; land.push(c, k)
    if (weather === 'snow') { const s = full(w('home3-key')), t = full(w('home3-key')); s.alpha = 0.95; t.alpha = 0.5; s.tint = t.tint = dimmed(time === 'night' ? 0xaec2f0 : 0xf4f8ff, 1); land.push(s, t) } }
  world.addChild(slice(tier === 3 ? bake(...land) : mid, 380, HOME.h))
  // 구름 그림자가 언덕을 지난다
  const shades = clouds.slice(0, 3).map((c, i) => { const s = sp(U.light); s.width = 620; s.height = 150; s.position.set(c.x, 610 + i * 120); s.tint = tier === 3 ? 0x12305a : 0x1f5a2a; s.alpha = (tier === 3 ? 0.22 : 0.3) * (time === 'night' && tier === 3 ? 0.4 : 1); world.addChild(s); return { s, x: c.x - 160 + i * 90, v: c.v * 2.2 } })
  const things = new PIXI.Container(); world.addChild(things)
  const cast = (x: number, y: number, rx: number, a = 0.3) => things.addChild(new PIXI.Graphics().ellipse(x + rx * 0.5, y + 2, rx, rx * 0.2).fill({ color: 0x143222, alpha: a }))
  const boat = sp(U.boat, 0.5, 0.8); boat.scale.set(0.3); boat.tint = tint(L.ground); boat.position.set(1494, 664); things.addChild(boat); boat.visible = !base; if (tier === 3 && L.lamp) glow(boat, 0, -40, 150, 0xffbf5a, 0.5 * L.lamp)

  // ── 깃발 줄 둘 · 바람개비 ──
  type Line = { a: [number, number]; b: [number, number]; sag: number; rope: Graphics; flags: Sprite[]; k: number }
  const lines: Line[] = ((bare ? [] : [[[1010, 700], [1190, 560], 26, 5], [[60, 612], [330, 640], 44, 7]]) as [[number, number], [number, number], number, number][]).map(([a, b, sag, n]) => {
    const k = scaleAt((a[1] + b[1]) / 2 + 80), pole = new PIXI.Graphics(); for (const [x, y] of [a, b]) { cast(x, y + 150 * k, 22 * k); pole.rect(x - 4 * k, y - 6, 9 * k, 156 * k).fill(tier === 3 ? dimmed(L.ground, 0.62) : 0xa9713c).rect(x - 4 * k, y - 6, 4 * k, 156 * k).fill({ color: 0xffe2b0, alpha: 0.35 }).circle(x + 0.5, y - 8, 7 * k).fill(0xffc64a) }
    const rope = new PIXI.Graphics(), flags = Array.from({ length: n }, (_, i) => { const s = sp(extra[i % 4], 0.5, 0.06); s.tint = tint(L.ground); return s }); things.addChild(pole, rope, ...flags); return { a, b, sag, rope, flags, k }
  })
  const pins = (bare ? [] : [{ x: 716, y: 902, k: 0.7 }, { x: 800, y: 884, k: 0.52 }]).map(o => { cast(o.x, o.y, 18, 0.24); const stick = new PIXI.Graphics().rect(o.x - 3, o.y - 128 * o.k * 1.4, 6, 128 * o.k * 1.4).fill(tier === 3 ? dimmed(L.ground, 0.8) : 0xf2dcb4), s = sp(U.pin); s.scale.set(o.k * 0.72); s.position.set(o.x, o.y - 128 * o.k * 1.4); s.tint = tint(L.ground); things.addChild(stick, s); return s })

  // ── 단계 3: 등불 ──
  const lampS: Sprite[] = [], pools: { s: Sprite; a: number; p: number }[] = []
  if (tier === 3) for (const [i, o] of LAMPS.entries()) {
    const k = scaleAt(o.y), s = sp(w('prop-lamp'), 0.5, 0.97); cast(o.x, o.y, 26 * k); s.scale.set(k * 0.72); s.position.set(o.x, o.y); s.tint = tint(L.lamp ? dimmed(L.ground, 1.25) : L.ground); things.addChild(s); lampS.push(s)
    if (L.lamp) { const y = o.y - 270 * k * 0.72; for (const [x, yy, r, a, ry] of [[o.x, o.y + 6 * k, 250 * k, 0.5, 74 * k], [o.x, y, 120 * k, 0.75, 120 * k], [o.x, y, 34 * k, 1, 34 * k]].filter((_, j) => !dimmer || j === 1)) pools.push({ s: glow(things, x, yy, r, 0xffb347, a * L.lamp, ry), a: a * L.lamp, p: i * 1.7 }) }
  }

  // ── 주인공과 곁 친구 ──
  const kit = people.length ? makeBodyKit(PIXI, tex(bodies[0])) : null
  const at0 = size(), z0 = Math.max(at0.w / HOME.w, at0.h / HOME.h), onScreen = (u: number, v: number) => [(u * at0.w - (at0.w - HOME.w * z0) / 2) / z0, HOME.h - (at0.h * (1 - v)) / z0]
  const walkers = people.map((who, n) => { const i = aside ? n + 1 : n, [ax, ay] = aside ? onScreen(FRIENDS_AT[n % 2][0], FRIENDS_AT[n % 2][1]) : [0, 0], h = aside ? (FRIENDS_TALL * at0.h) / z0 / (groupOf(who) === 3 ? 1.17 : 1) : i ? 176 - i * 8 : 250, x = aside ? ax : i ? 560 + (i - 1) * 104 : 330, y = aside ? ay : i ? 772 - (i - 1) * 6 : 846, r = pipRig(PIXI, BODY_RIG, kit!.sprite, h, who); cast(x - h * 0.1, y, h * 0.24, 0.34); r.view.position.set(x, y); if (tier === 3) { glow(things, x, y - h * 0.5, h * 0.62, 0xffdca0, 0.42, h * 0.66); r.view.tint = tint(dimmed(L.ground, 1.45)) } things.addChild(r.view); return { r, i, x, y, h, k: h / BODY_RIG.height } })

  const front = slice(full(U.front), base ? 600 : 718, HOME.h); front.tint = tint(L.near); front.width = HOME.w * 1.03; const front0 = -HOME.w * 0.015; world.addChild(front)
  const fly = sp(U.fly); fly.scale.set(46 / fly.texture.width); fly.tint = tint(L.ground); const gulls = [0, 1].map(i => { const s = sp(U.gull); s.scale.set((i ? 42 : 60) / s.texture.width); s.tint = tint(L.back); s.visible = !base; sky.addChild(s); return s }); if (!bare && (!L.lamp || tier === 2) && (weather === 'clear' || weather === 'breeze')) world.addChild(fly)
  const flies = Array.from({ length: tier === 3 && L.lamp >= 1 && weather !== 'rain' && weather !== 'snow' && !dimmer ? 16 : 0 }, () => ({ s: glow(world, 0, 0, 15, 0xe8ff8a, 0.9), x: 160 + rnd() * 1200, y: 560 + rnd() * 380, p: rnd() * TAU, f: 0.3 + rnd() * 0.5 }))

  // ── 날씨 ──
  let fall = Math.round((weather === 'rain' ? 90 : weather === 'snow' ? 70 : weather === 'breeze' ? 14 : 0) * (isCut('weather') ? 0.25 : 1))
  const drop = new PIXI.Graphics(); if (weather === 'rain') drop.roundRect(-2, -24, 4, 48, 2).fill({ color: 0xf2f9ff, alpha: 0.95 }); else if (weather === 'snow') drop.circle(0, 0, 6).fill(0xffffff); else drop.ellipse(0, 0, 9, 4.4).fill(0xffb7c0)
  const dt_ = fall ? ctx.app.renderer.generateTexture({ target: drop, resolution: 2 }) : null
  const drops = Array.from({ length: fall }, () => { const s = new PIXI.Sprite(dt_!), z = 0.5 + rnd() * 0.9; s.anchor.set(0.5); s.scale.set(z); s.alpha = 0.45 + z * 0.35; world.addChild(s); return { s, z, x: rnd() * HOME.w, y: rnd() * HOME.h, p: rnd() * TAU } })
  const rings = Array.from({ length: weather === 'rain' && !isCut('weather') ? 10 : 0 }, (_, i) => { const g = new PIXI.Graphics().ellipse(0, 0, 24, 8).stroke({ width: 2.4, color: 0xe8f6ff }); things.addChild(g); const u = i / 10; g.position.set(260 + u * 860 + rnd() * 60, 890 - u * 190 + rnd() * 30); return { g, p: rnd() } })
  drop.destroy()

  const fit = (W: number, Hh: number) => { const k = Math.max(W / HOME.w, Hh / HOME.h); world.scale.set(k); world.position.set((W - HOME.w * k) / 2, Hh - HOME.h * k) }
  const now0 = size(); fit(now0.w, now0.h)
  let slow = true // 입자를 끄면 false

  // ── 스스로 사는 주인공과 곁 친구, 누르면 한 낱말 ──
  const burst = new PIXI.Graphics(); world.addChild(burst); let hit: { x: number; y: number; at: number; person: number; part: Part | null; id?: string; big: boolean } | null = null, clock = 0
  const ends = (o: typeof hit) => !o || clock - o.at > TOUCH_S
  const live = (t: number) => {
    const touched = ends(hit) ? null : hit, u = touched ? (clock - touched.at) / TOUCH_S : 1
    walkers.forEach(o => {
      const l = lifeNow(t, o.i, time, weather, walkers.length > 1), P = o.r, J = P.joint, toward = o.i === 0 ? 1 : -1; P.reset(); const q = touched && l.act === 'sit' ? { ...liveAct(P, 'rest', 0, t), sx: 1, sy: 1 } : { sx: 1, sy: 1, ...liveAct(P, touched ? 'rest' : l.act, l.k, t, toward) }
      if (touched && !reduced) {
        const on = ease(u / 0.14) * (1 - ease((u - 0.72) / 0.28)), g = P.stage()
        if (touched.person === o.i) { // 눌린 곳으로 답한다: 머리는 까딱까딱 · 손은 흔들흔들 · 발은 한 발 들기
          if (touched.part === 'head') { J('head').rotation += 0.17 * Math.sin(u * 4 * Math.PI) * on; J('head').y -= 10 * hump(u / 0.3); P.face('happy') }
          else if (touched.part === 'foot') { J('leg-upper-r').rotation -= 0.55 * on; J('leg-lower-r').rotation += (0.35 + 0.35 * Math.sin(u * 6 * Math.PI)) * on; J('body').rotation -= 0.06 * on; if (on > 0.3) P.eyes(true, 6, 13) }
          else { P.front('arm-upper-l', true); moveArm(P, 'l', (g === 1 ? 1.6 : 1.9) + 0.22 * Math.sin(u * 8 * Math.PI) * on, 0.25, on); P.openHand('l', on > 0.3); P.face('happy') }
          q.y -= (g === 1 ? 46 : 26) * hump((u - 0.04) / 0.24)
        } else { // 다른 아이들은 그쪽을 본다. 주인공은 가리킨다
          const d = touched.x < o.x ? -1 : 1; P.turn(0.9 * d * on); J('head').rotation += 0.07 * d * on + (touched.y < 420 ? -0.05 * d * on : 0); if (o.i === 0 && touched.person < 0 && touched.big) { const s = d > 0 ? 'r' : 'l'; P.front(`arm-upper-${s}`, true); moveArm(P, s, -d * (touched.y < 420 ? 2 : 1.35), -d * 0.12, on); P.hand(s, on > 0.4 ? 'point' : null) }
        }
      }
      P.view.position.set(o.x + q.x * o.k, o.y + q.y * o.k); P.view.scale.set(o.k * (q.sx ?? 1), o.k * (q.sy ?? 1))
    })
    burst.clear(); if (touched && touched.person < 0 && !reduced && slow) { const e = clamp(u / 0.55), a = 1 - ease((u - 0.3) / 0.3); if (a > 0) { burst.ellipse(touched.x, touched.y, 20 + 74 * e, 20 + 74 * e).stroke({ width: 7 * (1 - e) + 1.5, color: 0xffffff, alpha: 0.85 * a }); for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + 0.3, d = 34 + 92 * ease(e); burst.ellipse(touched.x + Math.cos(q) * d, touched.y + Math.sin(q) * d + 40 * e * e, 11, 6).fill({ color: [0xffc64a, 0xff8f7a, 0x7fd0c4, 0xfff3d2][i % 4], alpha: a }) } } }
  }
  /** 눌린 소품이 한 번 폴짝한다. 걸음마다 제 크기를 새로 놓지 않는 것도 있어 준 만큼 도로 뺀다 */
  const props: Record<string, () => Container[]> = { orb: () => [orb], boat: () => [boat], fly: () => [fly], pin: () => pins, flag: () => lines.flatMap(l => l.flags), lamp: () => lampS, mill: () => (sails ? [sails] : []), ...Object.fromEntries(gulls.map((g, i) => [`gull${i}`, () => [g]])), ...Object.fromEntries(clouds.map((c, i) => [`cloud${i}`, () => [c.c]])), ...Object.fromEntries(markC.map((c, i) => [`mark${i}`, () => [c]])) }
  let gave: { list: Container[]; sx: number; sy: number } | null = null
  const giveBack = () => { if (gave) for (const c of gave.list) if (!c.destroyed) { c.scale.x /= gave.sx; c.scale.y /= gave.sy } gave = null }
  const hop = () => { if (reduced || !hit?.id || ends(hit)) return; const u = (clock - hit.at) / TOUCH_S, list = (props[hit.id]?.() ?? []).filter(c => { if (hit!.id !== 'lamp' && hit!.id !== 'pin' && hit!.id !== 'flag') return true; const g = c.parent!.toLocal({ x: hit!.x, y: hit!.y }, world); return Math.abs(c.x - g.x) < 120 }), a = Math.sin(u * 5 * Math.PI) * (1 - u) ** 1.5 * 0.26; gave = { list, sx: 1 + a, sy: 1 - a * 0.6 + 0.12 * hump(u / 0.4) }; for (const c of list) { c.scale.x *= gave.sx; c.scale.y *= gave.sy } }
  const here = (c: Container, dx = 0, dy = 0) => () => ({ x: c.x + dx, y: c.y + dy })
  const targets: Target[] = [
    ...(tier === 3 && !WL.veil ? [{ words: L.orb.kind === 'sun' ? ['sun', 'yellow'] : ['moon', 'night'], at: here(orb), rx: 92, ry: 92, id: 'orb' }] : []),
    ...(base ? [] : [...gulls.map((g, i) => ({ words: ['bird'], at: here(g), rx: 60, ry: 46, id: `gull${i}` })), ...clouds.map((c, i) => ({ words: weather === 'rain' ? ['rain', 'cloud'] : ['cloud', 'white'], at: here(c.c), rx: 150, ry: 74, id: `cloud${i}` })), { words: ['boat', 'ship'], at: here(boat, 0, -30), rx: 66, ry: 70, id: 'boat' }]),
    ...(bare ? [] : [{ words: ['butterfly', 'blue'], at: here(fly), rx: 54, ry: 48, id: 'fly' }, ...pins.map(p => ({ words: ['wind', 'toy'], at: here(p), rx: 62, ry: 70, id: 'pin' })), ...lines.map(l => ({ words: ['flag'], at: () => ({ x: (l.a[0] + l.b[0]) / 2, y: (l.a[1] + l.b[1]) / 2 + l.sag + 20 }), rx: Math.abs(l.b[0] - l.a[0]) / 2, ry: 74, id: 'flag' }))]),
    ...markC.map((c, i) => ({ words: MARK_WORDS[i], at: () => ({ x: MARKS[i].x, y: MARKS[i].y - MARKS[i].h * 0.5 }), rx: Math.max(56, MARKS[i].h * 0.42), ry: MARKS[i].h * 0.62, id: i === 3 ? 'mill' : `mark${i}` })),
    ...landTargets(tier, time, weather),
  ]
  const touch: HomeHandle['touch'] = (sx, sy, knows) => {
    if (!ends(hit)) return null // 앞의 낱말이 끝난 뒤에
    const x = (sx - world.x) / world.scale.x, y = (sy - world.y) / world.scale.y, out = (word: string | null, X: number, Y: number) => ({ word, x: world.x + X * world.scale.x, y: world.y + Y * world.scale.y })
    for (const o of walkers) { const tall = o.h * (o.r.stage() === 3 ? 1.17 : 1.05), rel = (o.y - y) / tall; if (rel < -0.06 || rel > 1.06 || Math.abs(x - o.x) > o.h * 0.34) continue; const part = partAt(rel, o.r.stage()), word = firstKnown(PART_WORDS[part], knows); hit = { x: o.x, y, at: clock, person: o.i, part: word ? part : 'hand', big: false }; return out(word, o.x, o.y - tall - 18) }
    const got = pick(targets, x, y, knows); if (!got) return null
    const at = got.target.at(), wide = got.target.rx > 300; hit = { x: wide ? x : at.x, y: wide ? y : at.y, at: clock, person: -1, part: null, id: got.target.id, big: true }; const top = hit.y - (wide ? 40 : Math.min(120, got.target.ry)) - 24, tall = 62 / world.scale.y; return out(got.word, hit.x, world.y / world.scale.y + top < tall ? hit.y + Math.min(120, got.target.ry) + 8 + tall : top) // 화면 위에 걸리면 아래에
  }
  const tick = (dt: number, now: number) => {
    clock += dt; giveBack()
    const A = reduced ? 0 : ambientScale(input.listening?.() ?? false, reduced), t = reduced ? 0 : now, wind = WL.wind
    clouds.forEach(o => { o.c.x = wrap(o.x + t * o.v * wind, -260, HOME.w + 260) }); shades.forEach(o => { o.s.x = wrap(o.x + t * o.v * wind, -420, HOME.w + 420) }); mist.forEach(o => { o.s.x = wrap(o.x + t * o.v, -460, HOME.w + 460) })
    stars.forEach(o => { o.g.alpha = L.star * (1 - WL.veil) * (0.55 + 0.45 * Math.sin(t * o.f + o.p)) }); shine.forEach((c, i) => { c.x = L.orb.x + Math.sin(t * 0.9 + i * 1.9) * (8 + i * 3) }); orb.rotation = L.orb.kind === 'sun' ? t * 0.04 : 0
    if (sails) sails.rotation = t * 0.42 * wind
    boat.position.set(1494 + Math.sin(t * 0.22) * 10, 664 + Math.sin(t * 1.1) * 4 * A); boat.rotation = Math.sin(t * 1.1 + 0.6) * 0.05 * A
    pins.forEach((s, i) => { s.rotation = t * (1.1 + i * 0.5) * wind })
    for (const l of lines) { const sway = Math.sin(t * 1.3 + l.a[0]) * 5 * A * wind; const at = (u: number) => [l.a[0] + (l.b[0] - l.a[0]) * u + sway * 4 * u * (1 - u) * 0.6, l.a[1] + (l.b[1] - l.a[1]) * u + 4 * u * (1 - u) * (l.sag + sway * 0.4)] as const; l.rope.clear().moveTo(...at(0)); for (let i = 1; i <= 12; i++) l.rope.lineTo(...at(i / 12)); l.rope.stroke({ width: 3.4 * l.k, color: tier === 3 ? dimmed(L.ground, 0.5) : 0x7d5327 })
      l.flags.forEach((s, i) => { const u = (i + 0.7) / (l.flags.length + 0.4), [x, y] = at(u); s.position.set(x, y); s.rotation = Math.sin(t * 2.3 + i * 0.8 + l.a[0]) * 0.13 * A * wind + 0.04 * (wind - 1); s.scale.set(l.k * 0.5, l.k * 0.5 * (1 + 0.05 * Math.sin(t * 3 + i) * A)) }) }
    pools.forEach(o => { o.s.alpha = o.a * (0.93 + 0.07 * Math.sin(t * 2.1 + o.p) * Math.sin(t * 3.7 + o.p)) })
    // 앞 풀은 바람에 아주 조금 기운다
    front.skew.x = Math.sin(t * 0.8) * 0.006 * A * wind; front.x = front0 + Math.tan(front.skew.x) * (HOME.h - 640)
    { const u = t * 0.32; fly.position.set(960 + Math.sin(u * 2.1) * 120 + Math.sin(u * 5) * 18, 780 + Math.sin(u * 3.3) * 46); fly.scale.x = (46 / fly.texture.width) * (0.35 + 0.65 * Math.abs(Math.sin(t * 7))) * (Math.cos(u * 2.1) > 0 ? 1 : -1) }
    gulls.forEach((s, i) => { s.visible = !base && !(tier === 3 && time === 'night') && !WL.veil; const u = wrap(t * (22 + i * 6) + i * 700 + 300, -120, HOME.w + 500); s.position.set(u, 250 - i * 70 + Math.sin(t * 0.8 + i) * 16); s.rotation = Math.sin(t * 0.8 + i + 1.4) * 0.09 })
    flies.forEach(o => { o.s.visible = slow; o.s.position.set(o.x + Math.sin(t * o.f + o.p) * 60, o.y + Math.sin(t * o.f * 1.6 + o.p) * 30); o.s.alpha = 0.9 * Math.max(0, Math.sin(t * 1.4 * o.f + o.p * 3)) })
    drops.forEach((o, i) => { o.s.visible = slow || i % 3 === 0; if (weather === 'rain') { const v = 980 * o.z; o.s.position.set(wrap(o.x - t * v * 0.16, -20, HOME.w + 20), wrap(o.y + t * v, -40, HOME.h)); o.s.rotation = 0.16 } else if (weather === 'snow') o.s.position.set(wrap(o.x + Math.sin(t * 0.6 + o.p) * 34 + t * 8, -10, HOME.w + 10), wrap(o.y + t * 58 * o.z, -10, HOME.h)); else { o.s.position.set(wrap(o.x + t * 150 * o.z, -20, HOME.w + 20), wrap(o.y + Math.sin(t * 1.4 + o.p) * 60 + t * 26, 300, HOME.h)); o.s.rotation = t * 2 + o.p } })
    rings.forEach((o, i) => { const u = (t * 0.9 + o.p + i * 0.13) % 1; o.g.scale.set(0.2 + u); o.g.alpha = 0.7 * (1 - u) })
    live(t); hop()
  }
  tick(0, 0)
  return { urls, tick, touch, resize: fit, shed: (f: Feature) => { if (f === 'particles') { slow = false; fall = 0 } }, ambient: ['cloud', 'shade', 'flag', 'pinwheel', 'boat', 'mill', ...(tier === 3 ? ['mist', 'lamp', 'weather'] : [])], probe: () => ({ ambientScale: reduced ? 0 : ambientScale(input.listening?.() ?? false, reduced), particles: slow ? drops.length + flies.length : 0 }), destroy: () => { dt_?.destroy(true); baked.forEach(t => t.destroy(true)); walkers.forEach(o => o.r.view.destroy({ children: true })) } }
}
