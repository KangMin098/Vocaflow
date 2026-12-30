// apps/web/src/components/kids/papercut/motion/story/story-scene.ts
// 콘티의 장면 하나를 처음부터 끝까지 돌리는 틀. 자세 이름과 초는 board.json 을 그대로 읽고, 서는 자리와 카메라는 cues.ts 가 정한다.
// 올리는 그림: 지금 모습의 주인공 하나, 이 장면에 나오는 친구만, 배경 한 곳(마침은 둘). 대사는 onLine 으로 부모에게 알린다(글 · 녹음은 부모).
import type { Container, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, type Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { clamp, ease, rest, step } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { arrive, keepVolume, leap } from '../principles'
import { BUDDY_S, type BuddyAct, type BuddyRig } from '../rig/buddy-rig'
import { fx, fxUrl } from '../rig/fx'
import { isKeeper, keeper, keeperBlinks, keeperUrl, keeperMoves, type KeeperPose } from '../rig/keepers'
import { pipRig } from '../rig/pip-rig'
import { moveUrls, sheetArt, sheetBuddy } from '../rig/sheet-buddy'
import { BUSH_ART, islandPlace, lightPlace, PLACE_H, tokenUrl } from '../world/anime'
import { buildPlace, type Place } from '../world/place'
import { mouthOpen, storyVoice, type Playback, type Voice } from './speech'
import { lineAt } from './encounters'
import { bloomX, castOf, colourOf, cuesOf, FILM_END, livelyPose, poseAt, secondsOf, type BoardScene, type Cue } from './cues'
import { grayFilter, type Gray } from './gray'

const DIR = '/kids/papercut/anime/', LIGHT = '/kids/papercut/world/light.webp', TALL = 0.34, LAMP = `${DIR}item/prop-lantern.webp`, /** 콘티의 말 → 그려 둔 자세. 바위처럼 잠든 Tam 은 눈을 감고 웅크린다 */ KEEP: Readonly<Record<string, KeeperPose>> = { rock: 'closed', rest: 'rest', talk: 'talk', point: 'point', greet: 'greet', joy: 'joy' }
export type StoryLine = { who: string; text: string; voice?: Voice }
export type StoryHandle = SceneHandle & { /** 다음 컷으로 */ next: () => void; skip: () => void; at: () => { cut: number; s: number } }
/** 처음 나타나는 것만(곁에 있던 친구가 옮겨 오는 것은 아니다) */ const COMES: ReadonlySet<string> = new Set(['peek', 'rise', 'roll', 'pop', 'door'])
type Pal = { n: string; R: BuddyRig; view: Container; shade: Container; h: number; x: number; y: number; on: { a: Exclude<BuddyAct, 'rest'>; k: number } | null }
const c01 = (s: number, a: number, d: number): number => clamp((s - a) / d), mix = (a: number, b: number, u: number): number => a + (b - a) * u

export async function buildStory(ctx: SceneContext, input: { scene: BoardScene; playback?: () => Playback | undefined; /** 첫 컷(섬 마침 영상 뒤에는 afterFilm(scene)) */ from?: number; who?: Who; listening?: () => boolean; onLine?: (l: StoryLine | null) => void; onSound?: (n: 'swish' | 'lift' | 'chime' | 'tap' | 'finish') => void; onEnd?: () => void }): Promise<StoryHandle> {
  const { PIXI, root, size, reduced } = ctx, { scene } = input, who = input.who ?? leadNow(), cues = cuesOf(scene), any = (f: (c: Cue) => unknown) => cues.some(f), names = castOf(scene), arts = names.flatMap(n => sheetArt(n) ?? []), keepers = [...new Set(cues.flatMap(c => c.keeper?.n ?? []))].filter(isKeeper), isle = scene.island, story = (n: string) => `${DIR}story/${n}.webp`
  const urls = [BODY_SHEET, LIGHT, LAMP, ...(artSheet(who) ? [artSheet(who)!] : []), ...arts.map(a => a.sheet), ...(reduced ? [] : moveUrls(arts)), ...keepers.map(keeperUrl), ...(reduced ? [] : keepers.flatMap(keeperMoves)), ...(any(c => c.boat) ? [story('boat')] : []), ...(any(c => c.stones) || any(c => c.friend?.in === 'roll' || c.encounter === 'drop') ? [story('pebble')] : []), ...(any(c => c.prints !== undefined) ? [story('print')] : []), ...(any(c => c.drop !== undefined) ? [story('drop')] : []), ...(any(c => c.shell !== undefined) ? [tokenUrl(1)] : []), ...(any(c => c.hum) ? [keeperUrl('hum-asleep'), ...(scene.id === 'i6-close' ? [keeperUrl('hum'), ...(reduced ? [] : keeperMoves('hum'))] : [])] : []), ...(any(c => c.friend?.in === 'rise' || c.friend?.in === 'pop') ? [BUSH_ART] : [])]
  const places = [...new Set(cues.map(c => c.place))]
  const [, stages] = await Promise.all([
    PIXI.Assets.load(urls),
    Promise.all(places.map(async p => {
      const box = new PIXI.Container()
      const S = await buildPlace({ ...ctx, root: box }, p === 'lh' ? lightPlace(isle) : islandPlace(isle))
      return {p,box,S}
    })),
  ])
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), view = new PIXI.Container(); root.addChild(view)
  const sites = new Map<Cue['place'], { box: Container; S: Place; back: Container; mid: Container; raw: Container; front: Container; sea: Container }>(); for (const {p,box,S} of stages) {
    const [b, m, , f] = box.children as Container[], back = new PIXI.Container(), sea = new PIXI.Container(); const mid = new PIXI.Container(); box.addChildAt(back, 0); box.addChildAt(sea, 1); box.addChildAt(mid, 2); back.addChild(b); mid.addChild(m)
    // 양옆 블록·꽃이 낮은 친구를 가리는 두 섬에선 배우 층만 앞으로 옮긴다.
    if ((isle === 2 && scene.kind !== 'meet') || isle === 6) box.addChild(S.on)
    view.addChild(box); sites.set(p, { box, S, back, mid, raw: m, front: f, sea })
  }
  const col = colourOf(scene.id), opening = cues[0].boat === 'moor' && !reduced, greys: Gray[] = col < 1 || opening ? [0, 1, 2].map(() => grayFilter(PIXI)) : []; for (const g of greys) g.filter.resolution = 'inherit' as unknown as number
  // 사람들은 한 벌만 만들고, 자리가 바뀌면 그 자리로 옮긴다
  const actors = new PIXI.Container(); actors.sortableChildren = true; const H = PLACE_H * TALL, k0 = H / BODY_RIG.height, P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, tex(BODY_SHEET)).sprite, H, who), hero = new PIXI.Container(); hero.label = 'mover'; hero.addChild(P.view)
  const shade = (r: number) => { const g = new PIXI.Graphics().ellipse(0, 0, r, r * 0.15).fill({ color: 0x4a2c3a, alpha: 0.25 }); g.zIndex = 1; actors.addChild(g); return g }, sprite = (u: string, h: number, ax = 0.5, ay = 1): Sprite => { const s = new PIXI.Sprite(tex(u)); s.anchor.set(ax, ay); s.scale.set(h / s.texture.height); s.visible = false; actors.addChild(s); return s }, light = (c: number): Sprite => { const s = new PIXI.Sprite(tex(LIGHT)); s.anchor.set(0.5); s.blendMode = 'add'; s.tint = c; s.visible = false; actors.addChild(s); return s }
  const hs = shade(H * 0.22); actors.addChild(hero)
  const pals = new Map<string, Pal>(arts.map(a => { const h = PLACE_H * 0.225, R = sheetBuddy(PIXI, a, tex(a.sheet), h, reduced), v = new PIXI.Container(); v.label = 'mover'; v.addChild(R.view); v.visible = false; const sh = shade(h * 0.33); sh.visible = false; actors.addChild(v); return [a.friend, { n: a.friend, R, view: v, shade: sh, h, x: 0, y: 0, on: null }] }))
  const keep = new Map(keepers.map(n => { const q = keeper(PIXI, n), sh = shade(150); q.view.visible = sh.visible = false; actors.addChild(q.view); return [n as string, { ...q, sh }] }))
  const lamp = sprite(LAMP, 150), lampGlow = light(0xffd27a), bigGlow = light(0xffe3a0), ray = new PIXI.Sprite(tex(LIGHT)); ray.anchor.set(0.5); ray.blendMode = 'add'; ray.tint = 0xffedb8; ray.visible = false; actors.addChild(ray); const unlit = new PIXI.Graphics().roundRect(1557, 194, 170, 122, 14).fill(0x2f2f55); unlit.visible = false; unlit.zIndex = 2; actors.addChild(unlit)
  const boat = any(c => c.boat) ? sprite(story('boat'), 500, 0.5, 0.94) : null, stones = any(c => c.stones) ? Array.from({ length: 5 }, () => ({ s: sprite(story('pebble'), 66, 0.5, 0.92), g: light(0xfff0b8) })) : [], prints = any(c => c.prints !== undefined) ? Array.from({ length: 11 }, () => sprite(story('print'), 46, 0.5, 0.5)) : [], drop = any(c => c.drop !== undefined) ? sprite(story('drop'), 84) : null, dropGlow = drop ? light(0xbdf4ff) : null, shell = any(c => c.shell !== undefined) ? sprite(tokenUrl(1), 96) : null, hums = any(c => c.hum) ? [keeper(PIXI, 'hum-asleep'), ...(scene.id === 'i6-close' ? [keeper(PIXI, 'hum')] : [])] : []; for (const h of hums) { h.view.visible = false; actors.addChild(h.view) }
  /** Hum 이 이름을 말하는 컷부터 색이 돌아온 모습이다 */ const woke = scene.cuts.findIndex(c => c.lines?.some(l => l[0] === 'hum'))

  // 배를 댄 물가: 영상의 끝 장처럼 왼쪽 아래로 물이 들어와 있다. 색은 섬의 색과 함께 돌아온다
  const cove = new PIXI.Container(); cove.visible = false; cove.zIndex = 0; actors.addChild(cove); const foam = new PIXI.Graphics(), water = new PIXI.Graphics(); if (opening) { cove.addChild(water, foam) }
  const shore = (T: number, c: number) => { const p: number[] = []; for (let i = 0; i <= 46; i++) { const u = i / 30, x = -120 + 1500 * u, y = 918 + 40 * u + 210 * u * u * u + 7 * Math.sin(i * 0.9 + T * 1.2) + 4 * Math.sin(i * 2.1 - T); p.push(x, y) } const mixc = (a: number, b: number) => [16, 8, 0].reduce((n, k) => n | (Math.round(mix((a >> k) & 255, (b >> k) & 255, c)) << k), 0); water.clear().poly([...p, 2180, 1950, -120, 1950]).fill(mixc(0x9ba0a6, 0x3fb7c9)); for (const [d, w, a] of [[34, 5, 0.35], [70, 4, 0.22], [112, 4, 0.16]] as const) water.poly(p.map((v, i) => (i % 2 ? v + d + 5 * Math.sin(i + T * 1.4) : v)), false).stroke({ width: w, color: 0xffffff, alpha: a }); foam.clear().poly(p, false).stroke({ width: 13, color: 0xffffff, alpha: 0.92 }) }
  const cover = new PIXI.Container(); cover.visible = false; actors.addChild(cover); if (any(c => c.friend?.in === 'rise' || c.friend?.in === 'pop')) for (const [dx, z, f] of [[-80, 1, 1], [80, 0.92, -1], [0, 1.14, 1]]) { const b = new PIXI.Sprite(tex(BUSH_ART)); b.anchor.set(0.5, 0.94); b.scale.set((230 / b.texture.height) * z * f, (230 / b.texture.height) * z); b.x = dx; cover.addChild(b) }
  const cloud = new PIXI.Container(); cloud.visible = false; actors.addChild(cloud); if (any(c => c.friend?.in === 'peek' || c.encounter === 'peek')) for (const [low, colour] of [[14, 0xe9bfd2], [0, 0xfff4ea], [-16, 0xffffff]] as const) { const b = new PIXI.Graphics(); for (const [x, y, r] of [[-120, 16, 66], [-60, -14, 84], [10, 4, 90], [84, -10, 78], [138, 18, 60]]) b.circle(x + (low < 0 ? -8 : 0), y + low, low < 0 ? r * 0.78 : r); cloud.addChild(b.fill(colour)) }
  const roll = stones.length || any(c => c.friend?.in === 'roll' || c.encounter === 'drop') ? sprite(story('pebble'), 150, 0.5, 0.5) : null
  // 그린 효과: 친구가 나올 때의 고리 · 자랄 때의 빛 · 색이 번지는 앞 가장자리 · 배가 닿을 때의 물보라
  const FXS = [...(any(c => c.boat) ? ['splash' as const] : []), ...(any(c => c.friend && COMES.has(c.friend.in)) ? ['friend-ring' as const] : []), ...(any(c => c.grow !== undefined) ? ['growth' as const, 'spark-large' as const] : []), ...(greys.length && any(c => c.colour) ? ['color-bloom' as const] : [])]; if (!reduced) await PIXI.Assets.load(FXS.map(fxUrl))
  const shows = new Map(FXS.map(n => { const f = fx(PIXI, n, n === 'splash' ? 345 : n === 'color-bloom' ? 5400 : n === 'friend-ring' ? 620 : n === 'growth' ? 980 : 1050); actors.addChild(f.view); return [n as string, f] })); { const b = shows.get('color-bloom'); if (b) { b.view.blendMode = 'add'; b.view.tint = 0xffd98a } }
  let cut = 0, s = 0, t = 0, over = false, camNow: [number, number, number] | null = null, camFrom: [number, number, number] | null = null, level = cues[0].lamp?.a ?? 0, W = 1, HH = 1, said = '', lineKey = '', heroX = 0, belled = -1, spreadDone = 0, dip = 0
  const land = (i: number) => { const c = cues[i], S = sites.get(c.place)!; for (const [p, q] of sites) q.box.visible = p === c.place; S.S.on.addChild(actors); if (greys.length) { S.back.filters = [greys[0].filter]; S.mid.filters = [greys[1].filter]; S.front.filters = [greys[2].filter] } }
  const jump = (i: number) => { const was = cues[cut].place, next = cues[i].place; const far = was !== next || !!cues[i].away; camFrom = far ? null : camNow; if (far) dip = 1; const before = cues[cut]; if (before.colour) spreadDone = Math.max(spreadDone, 1); cut = i; s = 0; land(i) }
  const bell = (k: number, n: 'swish' | 'lift' | 'chime' | 'tap' | 'finish') => { const id = cut * 10 + k; if (id > belled) { belled = id; input.onSound?.(n) } }
  const play = (p: Pal, a: Exclude<BuddyAct, 'rest'>) => { if (!p.on && !reduced) p.on = { a, k: 0 } }
  const paint = (dt: number, s: number, t: number) => {
    const B = scene.cuts[cut], C = cues[cut], len = B.s, site = sites.get(C.place)!, S = site.S, calm = ambientScale(input.listening?.() ?? false, reduced), size_ = (C.tall ?? TALL) / TALL
    // 카메라: 컷 안에서 천천히, 같은 자리의 다음 컷으로는 끊지 않고
    const a = C.cam[0], b = C.cam[1] ?? a, u = reduced ? 1 : ease(s / len), want: [number, number, number] = [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)], g = camFrom ? ease(c01(s, 0, 1.1)) : 1; camNow = camFrom ? [0, 1, 2].map(i => mix(camFrom![i], want[i], g)) as typeof want : want
    const f = S.toScreen(camNow[0], camNow[1]), z = Math.max(1, camNow[2]), vx = clamp((f.x * z - W / 2) / Math.max(1, W * z - W)) * (W * z - W), vy = clamp((f.y * z - HH / 2) / Math.max(1, HH * z - HH)) * (HH * z - HH); view.scale.set(z); view.position.set(-vx, -vy); const px = (x: number, y: number) => { const q = S.toScreen(x, y); return { x: q.x * z - vx, y: q.y * z - vy } }
    // 색
    if (greys.length) { const m = C.colour, base = col, r = m ? c01(s, m[0], m[1] - m[0]) : 0, o = px(m?.[2] ?? 1000, m?.[3] ?? 600), full = spreadDone > 0 && !m ? 1 : base; for (const q of greys) q.set(o.x, o.y, m ? (reduced ? 9999 : Math.hypot(W, HH) * 1.25 * ease(r)) : 0, full, Math.min(W, HH) * 0.16); if (m && r >= 1) spreadDone = 1; if (m) { if (r > 0) bell(1, 'chime') }
      // 섬 여는 영상을 이어받는다: 영상이 멈춘 크기에서 색이 끝까지 번진다. 섬 1 만은 잠깐 깨어났던 색이 도로 잦아들고, 이야기에서 하나씩 돌아온다
      if (opening && !cut) { const q0 = px(bloomX(isle), FILM_END.colour.y), r0 = px(bloomX(isle) + FILM_END.colour.r, 0).x - q0.x, e = ease(c01(s, 0.1, 1.7)), rr = col < 1 ? r0 * (1 - e) : mix(r0, Math.hypot(W, HH) * 1.3, e); for (const q of greys) q.set(q0.x, q0.y, Math.max(0.001, rr), col < 1 ? 0 : e >= 1 ? 1 : 0, Math.min(W, HH) * 0.1) } }
    // 주인공
    const leapIn = opening && !cut && s < (cues[0].hero?.[2]?.[0] ?? 0), pose = leapIn ? { name: 'air', since: s } : opening && !cut && s < 1.35 ? { name: 'land', since: s - 1.05 } : poseAt(B, s), keys = C.hero; hero.visible = hs.visible = !!keys && !!B.pose; if (keys && B.pose) {
      let i = 0; while (i < keys.length - 1 && s >= keys[i + 1][0]) i++; const A = keys[i], N = keys[i + 1] ?? A, v = N === A ? 0 : clamp((s - A[0]) / (N[0] - A[0])), air = pose.name === 'air' || (pose.name === 'land' && pose.since < 0.05), moving = N !== A && (pose.name === 'walk' || air) && Math.hypot(N[1] - A[1], N[2] - A[2]) > 4, x = reduced ? keys[keys.length - 1][1] : mix(A[1], N[1], v), y = reduced ? keys[keys.length - 1][2] : mix(A[2], N[2], air ? v * v : v) - (air ? 90 * Math.sin(Math.PI * v) : 0)
      let q: { x: number; y: number; sx?: number; sy?: number }; P.reset(); P.act(null)
      if (moving && !air) { const dist = Math.hypot(N[1] - A[1], N[2] - A[2]), rate = Math.min(12, Math.max(7, (dist / (N[0] - A[0])) * 0.075 / size_)); q = step(P, Math.floor(s * rate) % 8); if (N[1] < A[1]) { q.sx = -(q.sx ?? 1) } }
      else { q = rest(P, t, reduced); P.turn(0.75); const n = pose.name === 'walk' ? null : pose.name === 'talk' ? 'listen' : pose.name; if (n && n !== 'idle' && !(n === 'joy' && pose.since > 2.6) /* 두 팔은 잠깐만 든다 */) P.act(reduced ? n : livelyPose(n, pose.since, C.friend && COMES.has(C.friend.in) ? s - C.friend.t : null)); const ev = C.friend && s > C.friend.t && s < C.friend.t + 1.3; if (said === 'hero') P.mouth('mouthOpen'); else P.face(ev || (C.keeper?.poses[0][1] === 'rock' && s > 3.2 && s < 5) ? 'oh' : 'happy')
        if (n === 'joy') { const hop = Math.abs(Math.sin(pose.since * 4.4)) * 26 * Math.max(0, 1 - pose.since / 2.2); q.y -= hop } if (n === 'land') { const e = clamp(pose.since / 0.3), v2 = keepVolume(1 - 0.12 * Math.sin(Math.PI * e)); q.sx = v2.sx; q.sy = v2.sy } }
      if (!reduced && !air && pose.name !== 'walk') {
        const target = C.friend?.at ?? C.keeper?.at ?? C.hum ?? C.pals?.[0]?.at
        const delay = C.friend && COMES.has(C.friend.in) ? s - C.friend.t : -1
        if (target && delay >= .3 && delay < 1.2) P.act(delay < .76 ? 'look-back' : 'surprise')
        else if (target && pose.name === 'idle' && s > 1.4 && s < 2.55 && !said) P.act('think')
        if (target && (delay < 0 || delay >= .3)) {
          const side = Math.sign(target[0] - x)
          P.turn(.68 * side)
          const above = target[1] < y - 260
          P.eyes(true, 5 * side, above ? -5 : C.friend ? 3 : -1)
          if (above) {
            P.joint('head').rotation -= 0.16 * side
            if (pose.name === 'greet') P.act('wave')
          }
        }
      }
      if (!reduced && C.encounter === 'trip' && s < 1.6) {
        P.act(s < .32 ? 'prepare' : s < .56 ? 'air' : s < 1.16 ? 'land' : 'surprise')
        if (s > .56) bell(1, 'tap')
      }
      heroX = x; hero.position.set(x, y); hero.zIndex = air ? 5000 : y; hero.scale.set(size_); P.view.position.set(q.x * k0, q.y * k0); P.view.scale.set(k0 * (q.sx ?? 1), k0 * (q.sy ?? 1)); hs.position.set(x, air ? N[2] : y); hs.scale.set(size_)
    }
    if (!reduced) {
      const splash = shows.get('splash')
      if (splash && boat) {
        splash.view.position.set(boat.x + 96, boat.y - 4)
        splash.view.zIndex = boat.zIndex + 1
        splash.show(C.boat && boat.visible ? s - .35 : -1)
      }
      const m = C.colour, bl = shows.get('color-bloom'); if (bl) { const r = m ? c01(s, m[0], m[1] - m[0]) : 0; bl.view.position.set(m?.[2] ?? 0, m?.[3] ?? 0); bl.view.zIndex = 1; bl.view.alpha = 0.3 * (1 - r); bl.show(m && r > 0 && r < 1 ? r * 1.3 : -1) }
      const G = C.grow, gr = shows.get('growth'), st = shows.get('spark-large'); if (gr && st) { gr.view.position.set(heroX, hero.y + 6); gr.view.zIndex = hero.y - 1; gr.show(G === undefined ? -1 : s - G); st.view.position.set(heroX, hero.y - 230); st.view.zIndex = 4950; st.show(G === undefined ? -1 : s - G - 0.4) }
      const E = C.friend, ri = shows.get('friend-ring'); if (ri) { ri.view.position.set(E?.at[0] ?? 0, (E?.at[1] ?? 0) - 150); ri.view.zIndex = (E?.at[1] ?? 0) - 1; ri.show(E && !C.encounter && COMES.has(E.in) ? s - E.t - 0.55 : -1) } }
    // 친구들
    for (const p of pals.values()) { p.view.visible = p.shade.visible = false }
    const seat = (p: Pal, x: number, y: number, o: { sc?: number; rot?: number; sx?: number; sy?: number; lift?: number; z?: number; show?: boolean } = {}) => { const sc = size_ * (o.sc ?? 1); p.view.visible = o.show !== false; p.shade.visible = p.view.visible && (o.sc ?? 1) > 0.6 && !(o.z && o.z < 100); p.x = x; p.y = y; p.view.position.set(x, y - (o.lift ?? 0)); p.view.scale.set(sc * (o.sx ?? 1), sc * (o.sy ?? 1)); p.view.rotation = o.rot ?? 0; p.view.zIndex = o.z ?? y; p.shade.position.set(x, y); p.shade.scale.set(sc * (1 - 0.3 * clamp((o.lift ?? 0) / 200))) }
    for (const [i, q] of (C.pals ?? []).entries()) {
      const p = pals.get(q.n); if (!p) continue; let x = q.at[0], y = q.at[1], lift = 0; if (q.from && !reduced) { const d = Math.hypot(q.at[0] - q.from[0], q.at[1] - q.from[1]), quick = opening && !cut, T = quick ? 0.95 : d > 400 ? len * 0.94 : 1.4, e = c01(s, quick ? 0.35 + i * 0.22 : 0.1 + i * 0.12, T), w = d > 400 && !quick ? e : ease(e); x = mix(q.from[0], x, w); y = mix(q.from[1], y, w); if (e > 0 && e < 1) lift = 24 * Math.abs(Math.sin(s * 6.4 + i)) } if (q.gone && s < 0.06) play(p, 'wow') /* 영상의 끝 장에서 놀란 채 서 있다 */
      if (q.gone && !reduced && s > q.gone[0]) { const e = c01(s, q.gone[0], 1.5); x = mix(x, q.gone[1], e); y = mix(y, q.gone[2], e); lift = 46 * Math.abs(Math.sin(s * 8)); seat(p, x, y, { lift, sc: q.sc, show: e < 1 }); p.R.toward(1); continue }
      const passing = scene.id === 'i1-l2' && q.from && q.n === 'pip' && !reduced
      const arc = passing ? Math.sin(Math.PI * clamp((x - q.from![0]) / (q.at[0] - q.from![0]))) : 0
      seat(p, x, y + 97 * arc, { lift, sc: q.sc, z: arc > 0 ? 3000 : undefined })
      if (q.act && s >= q.act[0] && s < q.act[0] + 0.2) play(p, q.act[1]); p.R.toward(x < heroX ? 1 : -1)
    }
    const F = C.friend, fp = F && B.friend !== undefined || F ? pals.get(B.friend ?? scene.friend ?? '') : undefined; cover.visible = cloud.visible = false; if (roll) roll.visible = false
    if (F && fp) {
      const from = F.from ?? F.at, e = reduced ? 1 : c01(s, F.t, F.in === 'hop' ? Math.max(1.1, Math.hypot(F.at[0] - from[0], F.at[1] - from[1]) / 330) : 1.5), hop = c01(e, 0.42, 0.58), L = leap(0.12 + 0.76 * hop, 0.24, 0.8), out = ease(hop), x = mix(from[0], F.at[0], out), y = mix(from[1], F.at[1], out); if (e > 0 && F.in !== 'here') bell(2, F.in === 'roll' ? 'swish' : 'lift')
      if (C.encounter) {
        const style = C.encounter, [ax,ay] = F.at
        if (style === 'call' && s >= .12) bell(1, 'chime')
        if (style === 'peek') {
          const floating = ay < 800
          cloud.visible = floating || (!reduced && e < .94)
          cloud.position.set(ax + (floating ? 0 : 95), ay + (floating ? 75 : -70))
          cloud.zIndex = floating ? ay-1 : 3001
          cloud.alpha = floating ? .96 : 1 - ease(c01(e,.46,.48))
          seat(fp, ax + 155*(1-ease(e)), ay, { show: e>0, lift: 65*Math.sin(Math.PI*e) })
          if (floating) fp.shade.visible = false
        } else if (style === 'drop') {
          seat(fp,ax,ay)
          if (roll) {
            const k = c01(e,.12,.58)
            roll.visible = e > 0
            roll.zIndex = 3001
            roll.position.set(ax - 62 - e*132, ay - 40 - 148*(1-k*k) - (k===1 ? 24*Math.abs(Math.sin((e-.7)*19))*(1-e)/.3 : 0))
            roll.scale.set(72/roll.texture.height)
            if (k===1) bell(3,'tap')
          }
        } else if (style === 'return') {
          const away = Math.sin(Math.PI*e)
          seat(fp,ax + 390*away,ay,{lift: 56*Math.abs(Math.sin(4*Math.PI*e))})
          if (e < .5) fp.R.toward(1)
        } else if (style === 'descend') {
          const k = Math.min(1,e/.8)
          seat(fp, ax + 110*(1-k), ay, {show:e>0, lift:540*(1-k*k) + (k===1 ? 32*Math.sin((e-.8)*Math.PI*5) : 0)})
        } else {
          const k = ease(c01(e,style === 'trip' ? .25 : 0,.68))
          seat(fp, ax+320*(1-k),ay,{show:k>0,lift:64*Math.sin(Math.PI*k)})
        }
      } else if (F.in === 'here' && !F.orbit) seat(fp, ...F.at)
      else if (F.orbit && s < F.orbit[1]) { const w = c01(s, F.orbit[0], F.orbit[1] - F.orbit[0]), an = -0.35 - Math.PI * 2 * ease(w), cx = keys![0][1], cy = keys![0][2] - 150, on = ease(c01(s, 0, F.orbit[0] + 0.2)) * (1 - ease(c01(w, 0.86, 0.14))), ox = cx + 270 * Math.cos(an), oy = cy + 78 * Math.sin(an) + 120, o = w < 0.5 ? from : F.at; seat(fp, mix(o[0], ox, on), mix(o[1], oy, on), { lift: 14 * Math.sin(s * 9) * on, z: Math.sin(an) < 0 && on > 0.5 ? keys![0][2] - 30 : 4000, sc: 0.9 + 0.1 * (1 - on) }); fp.shade.visible = on < 0.3 }
      else if (F.in === 'peek') { const up = ease(c01(e, 0, 0.4)); cloud.visible = true; cloud.position.set(from[0], from[1] + 40 - 6 * Math.sin(t * 1.1)); cloud.zIndex = 3000; cloud.alpha = 0.96; seat(fp, from[0], from[1] + 40 + fp.h * 0.62 * (1 - up) + 5 * Math.sin(t * 1.6), { z: 2999, sc: 0.92, show: e > 0 }); fp.shade.visible = false }
      else if (F.in === 'rise' || F.in === 'pop') { const up = ease(c01(e, 0, F.in === 'pop' ? 0.2 : 0.4)); cover.visible = true; cover.position.set(from[0], from[1] + 26); cover.zIndex = from[1] + 27; cover.alpha = 1 - ease(c01(s, F.t + 2, 0.7)); cover.rotation = e > 0 && e < 0.5 ? 0.03 * Math.sin(s * 30) : 0; const hid = hop <= 0; seat(fp, x, hid ? from[1] + fp.h * 0.7 * (1 - up) : y, { lift: hid ? 0 : 170 * L.air, sx: L.sx, sy: L.sy, sc: mix(0.8, 1, out), z: hid ? from[1] + 26 : 3000, show: e > 0 }); if (hid) fp.shade.visible = false }
      else if (F.in === 'roll') { const w = ease(c01(e, 0, 0.8)), turn = -Math.PI * 4 * (1 - w), rx = mix(from[0], F.at[0], w), ball = e < 0.72; if (roll) { roll.visible = ball; roll.position.set(rx, F.at[1] - 56); roll.rotation = turn; roll.zIndex = F.at[1]; roll.scale.set((150 / roll.texture.height) * mix(0.52, 1, w)) } const g2 = c01(e, 0.72, 0.28); { const a = Math.max(0.35, arrive(g2)); seat(fp, F.at[0], F.at[1], { show: !ball, sy: a, sx: a * (1 + 0.1 * (1 - a)) }) } /* 납작한 줄로 보이지 않게 고르게 커진다 */ }
      else if (F.in === 'door') { const w = ease(e); seat(fp, mix(from[0], F.at[0], w), mix(from[1], F.at[1], w), { sc: mix(0.46, 1, w), lift: e > 0 && e < 1 ? 18 * Math.abs(Math.sin(s * 7)) : 0, show: e > 0 }) }
      else { const n = Math.max(1, Math.round(Math.hypot(F.at[0] - from[0], F.at[1] - from[1]) / 190)), w = e * n, h1 = e >= 1 ? 0 : Math.abs(Math.sin(Math.PI * w)); seat(fp, mix(from[0], F.at[0], e), mix(from[1], F.at[1], e) + (scene.id === 'i1-l5' ? 92 * Math.sin(Math.PI * e) : 0), { lift: 70 * h1, z: scene.id === 'i1-l5' ? 3000 : undefined }) }
      const open = F.t + (F.in === 'here' ? 0.3 : 1.7), again = (s - open) % 3.6; if (s > open && again < 0.05 && len - s > 1.2 && !(F.orbit && s < F.orbit[1])) play(fp, B.lines?.some(l => l[0] === fp.n) && Math.floor((s - open) / 3.6) === 0 ? 'say' : Math.floor((s - open) / 3.6) % 2 ? 'hello' : B.act ?? 'joy'); fp.R.toward(C.encounter === 'return' && e < .5 || fp.x < heroX ? 1 : -1)
    }
    for (const p of pals.values()) { if (p.on) { p.on.k += dt / BUDDY_S[p.on.a]; if (p.on.k >= 1) p.on = null } const talk = said === p.n; if (talk) p.R.act('say', .5); else if (p.on && p.on.a !== 'say') p.R.act(p.on.a, Math.max(.0001,p.on.k)); else p.R.act('rest',0); if (p.view.visible) p.R.tick(dt, talk) }
    // 섬지기
    for (const k of keep.values()) k.view.visible = k.sh.visible = false; const K = C.keeper; if (K) {
      let now: string = K.poses[0][1], since = s; for (const [w, n] of K.poses) if (s >= w) { now = n; since = s - w } const e = K.from && !reduced ? c01(s, 0, Math.min(1.5,len * 0.9)) : 1, x = mix(K.from?.[0] ?? K.at[0], K.at[0], e), y = mix(K.from?.[1] ?? K.at[1], K.at[1], e), high = K.h ?? 290
      const k = keep.get(K.n); if (k) {
        // 말할 때는 말하는 그림과 쉬는 그림을 오가고, 쉴 때는 눈을 깜박인다. 자세가 바뀌는 순간에만 살짝 눌렸다 편다
        const rock = now === 'rock', want = now === 'talk' ? 'rest' : KEEP[now] ?? 'rest', talks = said === K.n, br = 1 + (rock ? 0.02 : 0.012) * Math.sin(t * (rock ? 1 : 1.5)), pop = since < 0.4 && cut + s > 0.4 ? keepVolume(1 + 0.05 * Math.sin(Math.PI * (since / 0.4))) : { sx: 1, sy: 1 }, zz = high * k.unit, step_ = e < 1 ? Math.abs(Math.sin(s * 4)) : 0
        const entry = !reduced && e < 1
        const listens = !reduced && now === 'rest' && said === 'hero'
        k.pose(entry ? Math.floor(s * 5) % 2 ? 'walk-a' : 'walk-b' : listens ? 'think' : !reduced && B.grow && s > 2 && s < 3 ? 'surprise' : talks && !reduced ? 'talk' : want === 'rest' && !reduced && keeperBlinks(t) ? 'closed' : want); k.view.visible = k.sh.visible = true; k.view.position.set(x, y - 6 * step_); k.view.rotation = 0.012 * Math.sin(t * 0.9) + 0.02 * (step_ - 0.5) * (e < 1 ? 1 : 0); k.view.zIndex = y - 2; k.view.scale.set(zz * pop.sx * (rock ? 1.04 : 1) * (x > heroX ? -1 : 1), zz * br * pop.sy * (rock ? 0.9 : 1)); k.sh.position.set(x, y); k.sh.scale.set((high * 1.1) / 300)
      }
    }
    // 등불
    const M = C.lamp; lamp.visible = lampGlow.visible = !!M; bigGlow.visible = ray.visible = false; if (M) {
      const T = M.t ?? 0, got = M.from ? ease(c01(s, T, 1.1)) : 1, up = M.to ? ease(c01(s, T, 1.2)) : 0, hx = heroX - 128 * size_, hy = hero.y + 8, x0 = mix(M.from?.[0] ?? hx, hx, got), y0 = mix(M.from?.[1] ?? hy, hy, got) - (got > 0 && got < 1 ? 130 * Math.sin(Math.PI * got) : 0), x = mix(x0, M.to?.[0] ?? x0, up), y = mix(y0, M.to?.[1] ?? y0, up) - 40 * Math.sin(Math.PI * up); if (reduced) level = M.b; else level += (mix(M.a, M.b, M.from ? got : c01(s, T, 1)) - level) * Math.min(1, dt * 8); if (M.b > M.a && s > T + 0.2) bell(3, 'chime')
      lamp.visible = !M.from || s >= T; lampGlow.visible = lamp.visible; if (M.to && up >= 1) lamp.visible = lampGlow.visible = false; lamp.scale.set((150 / lamp.texture.height) * size_); lamp.position.set(x, y); lamp.zIndex = got < 1 || up > 0 ? 4500 : y + 1; const flick = 1 + 0.05 * Math.sin(t * 9) * calm + 0.03 * Math.sin(t * 23) * calm, beat = M.b > M.a ? 1 + 0.5 * Math.sin(Math.PI * c01(s, T, 1.1)) : 1; lampGlow.position.set(x, y - 54 * size_); lampGlow.width = lampGlow.height = (150 + 280 * level) * flick * beat * size_; lampGlow.alpha = 0.35 + 0.6 * level; lampGlow.zIndex = lamp.zIndex - 1
    }
    unlit.visible = C.beam !== undefined; unlit.alpha = 0.62; if (C.beam !== undefined) { const e = c01(s, C.beam, 1.2), lx = 1641, ly = 248; if (e > 0) { bell(4, 'finish'); bigGlow.visible = ray.visible = true; bigGlow.position.set(lx, ly); bigGlow.width = bigGlow.height = 620 * arrive(e); bigGlow.alpha = 0.8; bigGlow.zIndex = 3; const sw = reduced ? 0.5 : c01(s, C.beam + 0.4, Math.max(2, len - C.beam - 1)), an = mix(Math.PI * 1.06, Math.PI * 0.74, ease(sw)); ray.width = 2300; ray.height = 330; ray.rotation = an; ray.position.set(lx + Math.cos(an) * 900, ly + Math.sin(an) * 900); ray.alpha = 0.7 * e; ray.zIndex = 4; unlit.alpha = 0.62 * (1 - e) } S.beam(e) } else S.beam(cut && cues[cut - 1].beam !== undefined ? 1 : 0.2)
    // 놓인 것들
    cove.visible = C.boat === 'moor'; if (cove.visible) shore(reduced ? 0 : t, col < 1 ? 0 : cut ? 1 : ease(c01(s, 0.5, 1.4)))
    if (boat) { const b0 = C.boat; boat.visible = !!b0; if (b0 === 'moor') { if (boat.parent !== actors) actors.addChild(boat); boat.position.set(FILM_END.boat.x, FILM_END.boat.y + 3 * Math.sin(t * 1.3)); boat.scale.set(FILM_END.boat.h / boat.texture.height); boat.rotation = 0.012 * Math.sin(t * 1.1); boat.zIndex = 1047 } else if (b0 === 'sail' || b0 === 'leave') { if (boat.parent !== site.sea) site.sea.addChild(boat); site.sea.scale.copyFrom(site.raw.scale); site.sea.position.copyFrom(site.raw.position); const w = ease(s / len), far = b0 === 'sail' ? w : 0.8 - 0.25 * w; boat.position.set(mix(760, 250, far), mix(742, 850, far) + 5 * Math.sin(t * 1.5)); boat.scale.set((mix(90, 330, far) / boat.texture.height) * (b0 === 'sail' ? -1 : 1), mix(90, 330, far) / boat.texture.height); boat.rotation = 0.025 * Math.sin(t * 1.2) } else if (b0) { if (boat.parent !== actors) actors.addChild(boat); boat.position.set(290, 1078); boat.scale.set(560 / boat.texture.height); boat.rotation = 0; boat.zIndex = 940 } }
    const PATH = (i: number): [number, number] => [640 - i * 32, 1046 + (i % 2) * 24 - i * 5]
    prints.forEach((p, i) => { const on = C.prints === undefined ? 0 : c01(s, C.prints + i * 0.24, 0.3); p.visible = on > 0; const [x, y] = scene.kind === 'close' ? [960 - i * 34, 1112 + (i % 2) * 24 - i * 6] as const : PATH(i); p.position.set(x, y); p.rotation = -1.35; p.alpha = on; p.zIndex = 2 })
    if (drop && dropGlow) { const on = C.drop === undefined ? 0 : c01(s, C.drop, 0.6); drop.visible = dropGlow.visible = on > 0; drop.position.set(566, 1100); drop.scale.set((84 / drop.texture.height) * arrive(on)); drop.zIndex = 1100; dropGlow.position.set(566, 1060); dropGlow.width = dropGlow.height = 260 * on * (1 + 0.12 * Math.sin(t * 4)); dropGlow.alpha = 0.7; dropGlow.zIndex = 1101 }
    if (shell) { const on = C.shell === undefined ? 0 : ease(c01(s, C.shell, 1.1)); shell.visible = on > 0; shell.position.set(mix(520, 648, on), 1106 - 40 * Math.sin(Math.PI * on)); shell.zIndex = 1112 }
    hums.forEach((h, i) => { h.view.visible = !!C.hum && i === (hums.length > 1 && woke >= 0 && cut >= woke ? 1 : 0); if (!h.view.visible || !C.hum) return; const e = cut ? 1 : ease(c01(s, 0.6, 1.4)), br = keepVolume(1 + 0.02 * Math.sin(t * 1.4)), zz = (hums.length > 1 ? 252 : 190) * h.unit, talks = said === 'hum'; const waking = !reduced && i === 1 && cut === woke && s < 1.6
      h.pose(waking ? s < .28 ? 'sleep' : s < .65 ? 'stir' : s < 1 ? 'open' : 'rise' : talks && !reduced ? 'talk' : B.act === 'hello' || (i === 1 && cut === woke && s < 1.4) ? 'greet' : i === 1 && !reduced && keeperBlinks(t) ? 'closed' : 'rest'); h.view.position.set(C.hum[0], C.hum[1]); h.view.alpha = e; h.view.scale.set(zz * br.sx, zz * br.sy); h.view.zIndex = C.hum[1] })
    stones.forEach((q, i) => { const on = C.stones === 'glow' ? (cut ? 1 : c01(s, 0.7 + i * 0.75, 0.4)) : C.stones ? 1 : 0, X = 700 + i * 150, Y = 1112 - (i % 2) * 16, last = i === 4 && !!F; q.s.visible = !!C.stones && !last; q.g.visible = q.s.visible && on > 0; let x = X, y = Y, zz = 1; if (C.stones === 'tower' && i < 4) { const e = cut > 2 ? 1 : ease(c01(s, 0.5 + i * 0.8, 0.6)); x = mix(X, 800 + (i % 2) * 6, e); y = mix(Y, 1104 - i * 46, e) - 120 * Math.sin(Math.PI * e) * (e < 1 ? 1 : 0); zz = mix(1, 1.15 - i * 0.12, e) } q.s.position.set(x, y); q.s.scale.set((66 / q.s.texture.height) * zz * (1 + 0.16 * Math.sin(Math.PI * clamp(on)) * (on < 1 ? 1 : 0))); q.s.zIndex = 1100 + i; q.s.tint = on > 0 || col > 0.5 ? [0xffffff, 0xffe3d6, 0xe0f6e6, 0xe3e2ff, 0xffffff][i] : 0xd5d5da; q.g.position.set(x, y - 30); q.g.width = q.g.height = 170 * on; q.g.alpha = C.stones === 'tower' ? 0.2 : 0.55; q.g.zIndex = 1090 })
    if (C.grow !== undefined) { const e = c01(s, C.grow, 2.4); if (e > 0 && e < 1) { bell(5, 'chime'); bigGlow.visible = true; bigGlow.position.set(heroX, hero.y - 210); bigGlow.width = bigGlow.height = 1100 * Math.sin(Math.PI * e); bigGlow.alpha = 0.9; bigGlow.zIndex = 4900 } }
    dip = Math.max(0, dip - dt / 0.5); /* 자리가 바뀌는 컷은 끝나기 0.35초 전부터 크림빛으로 잠겼다가 다음 자리에서 풀린다 */ const leave = cues[cut + 1] && (cues[cut + 1].place !== C.place || cues[cut + 1].away) ? c01(s, len - 0.35, 0.35) : 0; root.alpha = reduced ? 1 : Math.min(1 - dip, 1 - leave, opening && !cut ? 1 : c01(cut ? 1 : s, 0, 0.4) || 0.001); S.look(reduced ? 0 : 0.12 * Math.sin(t * 0.17)); S.tick(t, calm)
  }
  // 줄임 모드에서는 한 컷을 한 번 그려 두고 대사의 시계만 계속 보낸다.
  let painted = -1
  const draw = (dt: number) => {
    const B = scene.cuts[cut], len = B.s
    const active = lineAt(scene, cues[cut], cut, s), key = active ? String(cut) : ''
    const voice = active && storyVoice(active.text)
    if (lineKey !== key) {
      lineKey = key
      input.onLine?.(active ? { who:active.who, text:active.text, voice:voice ?? undefined } : null)
    }
    said = active && mouthOpen(voice ?? undefined, input.playback?.()) ? active.who : ''
    if (!reduced) paint(dt, s, t)
    else if (painted !== cut) {
      paint(0, len * .84, 0)
      painted = cut
    }
  }
  const resize = (w: number, h: number) => { painted = -1; W = w; HH = h; for (const q of sites.values()) q.S.resize(w, h) }; const s0 = size(); land(0); if (input.from) jump(Math.min(cues.length - 1, input.from)); resize(s0.w, s0.h); draw(0)
  const total = secondsOf(scene), end = () => { if (!over) { over = true; input.onLine?.(null); input.onEnd?.() } }, forward = () => { if (cut + 1 < cues.length) jump(cut + 1); else end() }
  return {
    urls: [...urls, ...[...sites.values()].flatMap(q => q.S.urls)], ambient: ['light'], resize, shed(f) { for (const q of sites.values()) q.S.shed(f) }, probe: () => ({ ambientScale: ambientScale(input.listening?.() ?? false, reduced), particles: [...sites.values()][0].S.motes() }), destroy() { over = true; for (const q of sites.values()) { q.back.filters = []; q.mid.filters = []; q.front.filters = [] } for (const g of greys) g.filter.destroy() },
    tick(dt) { if (over) return; t += dt; s += dt; if (s >= scene.cuts[cut].s) { const more = s - scene.cuts[cut].s; if (cut + 1 >= cues.length) { s = scene.cuts[cut].s; draw(dt); end(); return } jump(cut + 1); s = more } draw(dt) }, next: forward, skip: end, at: () => ({ cut, s: Math.min(total, scene.cuts.slice(0, cut).reduce((n, q) => n + q.s, 0) + s) }),
  }
}
