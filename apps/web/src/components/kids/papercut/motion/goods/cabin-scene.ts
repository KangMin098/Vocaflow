// apps/web/src/components/kids/papercut/motion/goods/cabin-scene.ts
// 선실 — 굿즈를 끌어 선반과 벽에 놓고, 주인공에게 끌어다 달고, 누르면 앞으로 나와 몸짓 하나를 하고 돌려 볼 수 있다.
// 소리 · 저장 · 가진 것은 모른다. 바뀐 자리와 차림을 onRoom · onOutfit 으로, 한마디 할 때를 onSay 로 부모에게 알린다. 수도 빈칸도 그리지 않는다.
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, type Group, type Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { react } from '../grow/react'
import { clamp, ease, hello, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { keepVolume } from '../principles'
import { goodOf, bigUrl, goodUrl, setOutfit, spinUrl, SPINS, toggleWear, type Good, type Outfit } from '../rig/goods'
import { pipRig } from '../rig/pip-rig'
import { faceOf, firstGoods, inBasket, nearestSpot, put, ROOM_H, ROOM_W, ROOMS, settle, spotsIn, type Shelf } from './room'

const ROOM = '/kids/papercut/anime/room/', LIGHT = '/kids/papercut/world/light.webp', SHOW = { x: 750, y: 470, h: 470 }
/** 갈래마다 선반 위의 키 */
const TALL: Partial<Record<Good['kind'], number>> = { sticker: 96, badge: 84, keyring: 108, stand: 128, doll: 122, poster: 172, figure: 140, scene: 146, hat: 88, scarf: 80 }
export type CabinInput = { tier: Group; who?: Who; owned: readonly string[]; at: Shelf; outfit: Outfit; listening?: () => boolean; onRoom?: (at: Shelf) => void; onOutfit?: (o: Outfit) => void; onSay?: (g: Good) => void; onSound?: (n: 'lift' | 'tap' | 'chime') => void }
export type CabinHandle = SceneHandle & { down: (x: number, y: number) => void; move: (x: number, y: number) => void; up: () => void; /** 이름으로 꺼내 보기(자판 · 화면 읽기) */ show: (id: string | null) => void; shown: () => string | null; state: () => { at: Shelf; outfit: Outfit } }
type Bit = { id: string; good: Good; box: Container; pic: Sprite; shade: Graphics; h: number; x: number; y: number; vx: number; vy: number; tx: number; ty: number; land: number; /** 지금 키가 갈 곳: 선반 칸에 맞춘다 */ th: number; tilt: number; faces?: Texture[]; big?: Texture }

export async function buildCabin({ PIXI, root, size, reduced }: SceneContext, input: CabinInput): Promise<CabinHandle> {
  const who = input.who ?? leadNow(), tier = input.tier, S = ROOMS[tier], HERO = { x: S.hero, y: 846, h: 430 }, owned = input.owned.filter(g => goodOf(g)), urls = [`${ROOM}cabin${tier}.webp`, `${ROOM}deco-shelf-wood.webp`, `${ROOM}basket.webp`, `${ROOM}deco-rug-round.webp`, LIGHT, BODY_SHEET, ...(artSheet(who) ? [artSheet(who)!] : [])]
  const { first, later } = firstGoods(owned, input.at, tier, input.outfit)
  const [, got] = await Promise.all([
    PIXI.Assets.load(urls),
    Promise.allSettled(first.map(g => PIXI.Assets.load<Texture>(goodUrl(g)))),
  ])
  const have = first.filter((_, i) => got[i].status === 'fulfilled'); urls.push(...have.map(goodUrl)); const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  let worn = input.outfit, at = settle(input.at, have, tier, worn); setOutfit(worn)
  const world = new PIXI.Container(), things = new PIXI.Container(), glow = new PIXI.Sprite(tex(LIGHT)), dim = new PIXI.Graphics().rect(-1500, -900, 4500, 2700).fill(0x2b1a2e), halo = new PIXI.Sprite(tex(LIGHT)), front = new PIXI.Container(); root.addChild(world); const below = new PIXI.Sprite(tex(urls[0])), wall = new PIXI.Sprite(tex(urls[0])), z0 = ROOM_W / wall.texture.width; wall.scale.set(z0); below.scale.set(z0, -z0); below.y = ROOM_H * 2 - 1; world.addChild(new PIXI.Graphics().rect(-400, -900, 2300, 902).fill([0x6b3a26, 0x5a2f20, 0x6d4468][tier - 1]), below, wall)
  const sun = new PIXI.Sprite(tex(LIGHT)); sun.anchor.set(0.5); sun.blendMode = 'add'; sun.tint = 0xffc27a; sun.position.set(S.sun[0], S.sun[1]); sun.width = sun.height = 760; world.addChild(sun)
  for (const r of S.rows) if (r.extra) { const s = new PIXI.Sprite(tex(urls[1])); s.width = r.x1 - r.x0 + 30; s.scale.y = s.scale.x * 0.8; s.position.set(r.x0 - 15, r.y - 7); world.addChild(s) }
  const rug = new PIXI.Sprite(tex(urls[3])); rug.anchor.set(0.5); rug.width = 340; rug.height = 104; rug.position.set(HERO.x, HERO.y + 2); world.addChild(rug)
  const foot = new PIXI.Graphics().ellipse(0, 0, 96, 15).fill({ color: 0x3b2030, alpha: 0.3 }); foot.position.set(HERO.x, HERO.y); const P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, tex(BODY_SHEET)).sprite, HERO.h, who), k0 = HERO.h / BODY_RIG.height
  glow.anchor.set(0.5); glow.blendMode = 'add'; glow.tint = 0xffe08a; glow.alpha = 0; things.sortableChildren = true; const basket = new PIXI.Sprite(tex(urls[2])); basket.position.set(S.basket, 778); basket.width = 940; basket.zIndex = 820; things.addChild(basket)
  halo.anchor.set(0.5); halo.blendMode = 'add'; halo.tint = 0xffd890; halo.position.set(SHOW.x, SHOW.y - 40); halo.width = halo.height = 1000; dim.alpha = halo.alpha = 0; world.addChild(glow, foot, P.view, things, dim, halo, front)
  const makeBit = (id: string): Bit => { const good = goodOf(id)!, box = new PIXI.Container(), pic = new PIXI.Sprite(tex(goodUrl(id))), h = TALL[good.kind] ?? 100, shade = new PIXI.Graphics().ellipse(0, 0, h * 0.34, 6).fill({ color: 0x3b2030, alpha: 0.32 }); pic.anchor.set(0.5, good.kind === 'poster' ? 0.5 : 1); box.addChild(shade, pic); shade.visible = good.kind !== 'poster' || tier > 1 /* 큰 배에서는 벽에 기대 세운다 */; things.addChild(box); return { id, good, box, pic, shade, h, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, land: 1, th: h, tilt: 0 } }
  const bits = have.map(makeBit)
  const of = (id: string) => bits.find(b => b.id === id), isWorn = (id: string) => worn.hat === id || worn.scarf === id || worn.bag.includes(id)
  const spots = new Map(spotsIn(tier).map(q => [q.id, q])), spotOf = (s: string) => spots.get(s) ?? null
  /** 저마다 제자리 */
  const seat = (snap = false) => {
    const tray = inBasket(have, at, worn), step = Math.min(112, 840 / Math.max(1, tray.length)); for (const b of bits) {
      const p = at[b.id] ? spotOf(at[b.id]) : null, i = tray.indexOf(b.id); b.box.visible = !!p || i >= 0; b.th = p ? Math.min(TALL[b.good.kind] ?? 100, p.cap) : TALL[b.good.kind] ?? 100; if (p) { b.tx = p.x; b.ty = p.y } else if (i >= 0) { b.tx = S.basket + 470 + (i - (tray.length - 1) / 2) * step; b.ty = b.good.kind === 'poster' ? 776 : 836 }
      b.box.zIndex = p ? 100 + p.y : 815; if (snap) { b.x = b.tx; b.y = b.ty; b.h = b.th }
    }
  }
  seat(true)
  let gone = false, t = 0, held: { b: Bit; ox: number; oy: number; x: number; y: number; far: number; from: 'room' | 'hero' } | null = null, show: { b: Bit; at: number; turn: number; spin: number; act: number; grab: number | null; far: number } | null = null, leaving: { b: Bit; k: number } | null = null, mood: { k: number; kind: 'glad' | 'hi' } | null = null, F = { z: 1, x: 0, y: 0 }
  const local = (x: number, y: number) => ({ x: (x - F.x) / F.z, y: (y - F.y) / F.z }), onHero = (x: number, y: number) => Math.abs(x - HERO.x) < 150 && y > HERO.y - HERO.h * 1.12 && y < HERO.y + 20, wears = (b: Bit) => ['badge', 'keyring', 'hat', 'scarf'].includes(b.good.kind)
  const warm = later.length ? requestAnimationFrame(() => {
    if (gone) return
    void Promise.allSettled(later.map(id => PIXI.Assets.load<Texture>(goodUrl(id)))).then(results => {
      if (gone || things.destroyed) return
      const added = later.filter((_,i) => results[i].status === 'fulfilled')
      have.push(...added)
      have.sort((a,b) => owned.indexOf(a) - owned.indexOf(b))
      const extras = added.map(makeBit)
      bits.push(...extras)
      seat()
      for (const b of extras) { b.x = b.tx; b.y = b.ty; b.h = b.th }
    })
  }) : null
  const say = (o: { at?: Shelf; outfit?: Outfit }) => { if (o.outfit) { worn = o.outfit; setOutfit(worn); input.onOutfit?.(worn) } const n = settle(o.at ?? at, have, tier, worn); if (JSON.stringify(n) !== JSON.stringify(at)) { at = n; input.onRoom?.(at) } seat() }
  const open = (b: Bit) => {
    show = { b, at: 0, turn: 0, spin: 0, act: 0, grab: null, far: 0 }; leaving = null; front.addChild(b.box); input.onSay?.(b.good); input.onSound?.('chime')
    // 큰 그림과 돌리는 여덟 칸은 지금 앞으로 나온 것만 올리고, 들어가면 내린다
    if (!b.big) void PIXI.Assets.load<Texture>(bigUrl(b.id)).then(x => { if (gone || (show?.b !== b && leaving?.b !== b)) { void PIXI.Assets.unload(bigUrl(b.id)); return } b.big = x }).catch(() => {})
    if (SPINS.includes(b.id) && !b.faces) void PIXI.Assets.load<Texture>(spinUrl(b.id)).then(s => { if (gone || (show?.b !== b && leaving?.b !== b)) { void PIXI.Assets.unload(spinUrl(b.id)); return } const w = s.width / 8; b.faces = Array.from({ length: 8 }, (_, i) => new PIXI.Texture({ source: s.source, frame: new PIXI.Rectangle(i * w, 0, w, s.height) })) }).catch(() => {})
  }
  const close = () => { if (!show) return; leaving = { b: show.b, k: 0 }; show = null }
  const draw = (dt: number) => {
    t += dt; const calm = ambientScale(input.listening?.() ?? false, reduced)
    // 주인공
    let q: { x: number; y: number; sx?: number; sy?: number }; P.reset(); P.act(null); if (mood) { mood.k += dt / (mood.kind === 'glad' ? 1.3 : 1.4); q = reduced ? rest(P, t, true) : mood.kind === 'glad' ? react(P, 'right', clamp(mood.k), t) : hello(P, clamp(mood.k), t); if (mood.k >= 1) mood = null } else { q = rest(P, t, reduced); P.face(held ? 'happy' : 'smile'); if (held && !reduced) { P.turn(0.8); if (wears(held.b)) P.act('curious') } }
    P.view.position.set(HERO.x + q.x * k0, HERO.y + q.y * k0); P.view.scale.set(k0 * (q.sx ?? 1), k0 * (q.sy ?? 1)); sun.alpha = 0.32 + 0.05 * Math.sin(t * 0.7) * calm
    // 놓을 자리의 빛
    let aim: { x: number; y: number; r: number } | null = null; if (held && held.far > 10) { if (wears(held.b) && onHero(held.x, held.y)) aim = { x: HERO.x, y: HERO.y - HERO.h * 0.5, r: 300 }; else { const s = nearestSpot(held.b.id, held.x, held.y, tier); if (s) aim = { x: s.x, y: s.wall ? s.y : s.y - 44, r: 110 } } }
    if (aim) { glow.position.set(aim.x, aim.y); glow.width = glow.height = aim.r * 2 * (1 + 0.05 * Math.sin(t * 5)) } glow.alpha += ((aim ? 0.75 : 0) - glow.alpha) * Math.min(1, dt * 12)
    for (const b of bits) {
      if (!b.box.visible || show?.b === b || leaving?.b === b) continue; const mine = held?.b === b
      if (mine) { const nx = held!.x + held!.ox, ny = held!.y + held!.oy; b.tilt += (Math.max(-0.35, Math.min(0.35, (nx - b.x) * 0.012)) - b.tilt) * Math.min(1, dt * 14); b.x += (nx - b.x) * Math.min(1, dt * 26); b.y += (ny - b.y) * Math.min(1, dt * 26); b.land = 0 }
      else if (reduced) { b.x = b.tx; b.y = b.ty; b.tilt = 0; b.land = 1 }
      else { const far = Math.hypot(b.tx - b.x, b.ty - b.y); if (far > 0.5) { const s = Math.min(1, dt * 13); b.x += (b.tx - b.x) * s; b.y += (b.ty - b.y) * s; if (far > 8) b.land = 0 } else { b.x = b.tx; b.y = b.ty } if (far < 8 && b.land < 1) b.land = Math.min(1, b.land + dt / 0.42); b.tilt += -b.tilt * Math.min(1, dt * 9) }
      b.h += ((mine ? TALL[b.good.kind] ?? 100 : b.th) - b.h) * (reduced ? 1 : Math.min(1, dt * 12)); const s = b.h / b.pic.texture.height, v = b.land > 0 && b.land < 1 ? keepVolume(1 - 0.16 * Math.sin(b.land * Math.PI * 2.4) * (1 - b.land)) : { sx: 1, sy: 1 }, up = mine ? 1.16 : 1; b.pic.y = 0
      const bounce = !reduced && !mine && b.land > 0 && b.land < 1 ? 12 * Math.sin(Math.PI * b.land) * (1 - b.land) : 0
      b.box.position.set(b.x, b.y - bounce); b.pic.rotation = b.tilt; b.pic.scale.set(s * v.sx * up, s * v.sy * up); b.shade.alpha = mine ? 0 : 1; if (b.good.kind === 'poster') b.shade.y = b.h / 2 - 2; if (b.good.kind === 'keyring' && !mine && !reduced) b.pic.rotation = b.tilt + Math.sin(t * 1.3 + b.tx) * 0.02 * calm
    }
    // 앞으로 나온 하나
    const on = show, b = on?.b ?? leaving?.b; if (on) on.at = Math.min(1, on.at + dt / (reduced ? 0.01 : 0.34)); else if (leaving) leaving.k = Math.min(1, leaving.k + dt / (reduced ? 0.01 : 0.28))
    const u = on ? ease(on.at) : leaving ? 1 - ease(leaving.k) : 0; dim.alpha = 0.62 * u; halo.alpha = 0.5 * u
    if (b) {
      const H = Math.min(SHOW.h, (900 / b.pic.texture.width) * b.pic.texture.height), wall = b.good.kind === 'poster', sy = SHOW.y + (wall ? 0 : H / 2); let hop = 0, turn = 0, v = { sx: 1, sy: 1 }, lean = 0
      if (on) { if (on.at >= 1 && on.act < 1) on.act = Math.min(1, on.act + dt / 1.15); const a = on.act; if (a > 0 && a < 1 && !reduced) { if (a < 0.18) v = keepVolume(1 - 0.13 * Math.sin((a / 0.18) * Math.PI * 0.5)); else if (a < 0.62) { const w = (a - 0.18) / 0.44; hop = 96 * Math.sin(Math.PI * w); v = keepVolume(1 + 0.07 * Math.cos(Math.PI * w)); lean = 0.1 * Math.sin(Math.PI * 2 * w) } else { const w = (a - 0.62) / 0.38; v = keepVolume(1 - 0.13 * Math.sin(w * Math.PI * 2.5) * (1 - w)) } }
        if (on.grab === null && !reduced) { on.turn += on.spin * dt; on.spin *= Math.exp(-dt * 2.4); if (Math.abs(on.spin) < 0.5) { const full = Math.round(on.turn / (Math.PI * 2)) * Math.PI * 2; on.turn += (full - on.turn) * Math.min(1, dt * 5) } } turn = on.turn
        if (b.faces && !reduced && on.grab === null && on.far === 0 && on.act < 1) {
          turn += Math.PI * 2 * ease(Math.max(0, (on.act - .24) / .76))
        }
      }
      const s = b.h / goodTex(b).height, S1 = H / goodTex(b).height, z = s + (S1 - s) * u; b.box.position.set(b.tx + (SHOW.x - b.tx) * u, b.ty + (sy - b.ty) * u - hop - 60 * Math.sin(Math.PI * u) * (u < 1 ? 1 : 0)); b.shade.alpha = 0; b.pic.rotation = lean
      const cell = b.faces && Math.abs(turn) > 0.02 ? faceOf(turn) : -1, spun = cell >= 0 ? (goodTex(b).height / b.faces![cell].height) * 1.06 : 1; b.pic.texture = cell >= 0 ? b.faces![cell] : goodTex(b); const c = Math.cos(turn), flat = cell >= 0 ? 1 : (c < 0 ? -1 : 1) * Math.max(0.07, Math.abs(c)); b.pic.scale.set(z * v.sx * flat * spun, z * v.sy * spun); b.pic.tint = cell < 0 && c < 0 ? 0xd9c3b4 : 0xffffff
      if (leaving && leaving.k >= 1) { drop(b); b.x = b.tx; b.y = b.ty; b.land = 0.001; b.tilt = 0; things.addChild(b.box); leaving = null }
    }
  }, goodTex = (b: Bit) => b.big ?? tex(goodUrl(b.id))
  /** 들어간 것의 큰 그림을 내린다 */
  const drop = (b: Bit) => { b.pic.texture = tex(goodUrl(b.id)); b.pic.tint = 0xffffff; if (b.big) { b.big = undefined; void PIXI.Assets.unload(bigUrl(b.id)) } if (b.faces) { for (const f of b.faces) f.destroy(); b.faces = undefined; void PIXI.Assets.unload(spinUrl(b.id)) } }
  const fit = (w: number, h: number) => { const z = Math.max(w / ROOM_W, h / ROOM_H), all = Math.min(w / ROOM_W, h / ROOM_H), zz = Math.min(z, all * 1.06); F = { z: zz, x: (w - ROOM_W * zz) / 2, y: (h - ROOM_H * zz) / 2 }; world.scale.set(zz); world.position.set(F.x, F.y) }; const s0 = size(); fit(s0.w, s0.h); draw(0)
  return {
    urls, destroy() { gone = true; if (warm !== null) cancelAnimationFrame(warm); for (const b of bits) if (b.big || b.faces) drop(b) }, resize: fit, ambient: ['light'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: 0 }), tick: dt => draw(dt), shown: () => show?.b.id ?? null, state: () => ({ at, outfit: worn }), show(id) { if (!id) { close(); return } const b = of(id); if (b && b.box.visible) { if (show) { drop(show.b); things.addChild(show.b.box); show.b.x = show.b.tx; show.b.y = show.b.ty } open(b) } },
    down(px, py) {
      const p = local(px, py); if (show) { show.grab = p.x; show.far = 0; return } if (leaving) return
      const hit = bits.filter(b => b.box.visible && Math.abs(p.x - b.x) < Math.max(44, (b.h / b.pic.texture.height) * b.pic.texture.width * 0.55) && (b.good.kind === 'poster' ? Math.abs(p.y - b.y) < b.h * 0.55 : p.y < b.y + 14 && p.y > b.y - Math.max(92, b.h * 1.08))).sort((a, b) => Math.hypot(a.x - p.x, a.y - 50 - p.y) - Math.hypot(b.x - p.x, b.y - 50 - p.y))[0]
      if (hit) { held = { b: hit, ox: hit.x - p.x, oy: hit.y - p.y, ...p, far: 0, from: 'room' }; hit.box.zIndex = 5000; return }
      if (onHero(p.x, p.y)) { const last = worn.bag[worn.bag.length - 1] ?? worn.scarf ?? worn.hat, b = last ? of(last) : null; if (b) held = { b, ox: 0, oy: b.h / 2, ...p, far: 0, from: 'hero' }; else if (!mood) mood = { k: 0, kind: 'hi' } }
    },
    move(px, py) {
      const p = local(px, py); if (show) { if (show.grab === null) return; const d = p.x - show.grab; show.far += Math.abs(d); show.grab = p.x; show.turn += d * 0.012; show.spin = d * 0.6; return }
      if (!held) return; held.far += Math.hypot(p.x - held.x, p.y - held.y); held.x = p.x; held.y = p.y; if (held.from === 'hero' && held.far > 14 && isWorn(held.b.id)) { const b = held.b; b.x = p.x; b.y = p.y + b.h / 2; say({ outfit: toggleWear(worn, b.id) }); b.box.visible = true; b.box.zIndex = 5000; input.onSound?.('lift') } else if (held.far > 10 && held.b.land !== 0) input.onSound?.('lift')
    },
    up() {
      if (show) { const s = show; s.grab = null; if (s.far < 8 && s.at >= 0.6) close(); return } const h = held; held = null; if (!h) return
      if (h.from === 'hero' && isWorn(h.b.id)) { if (!mood) mood = { k: 0, kind: 'hi' }; return } if (h.far <= 10) { seat(); open(h.b); return }
      if (wears(h.b) && onHero(h.x, h.y)) { say({ outfit: toggleWear(worn, h.b.id) }); mood = { k: 0, kind: 'glad' }; input.onSound?.('chime'); return }
      say({ at: put(at, h.b.id, nearestSpot(h.b.id, h.x, h.y, tier)?.id ?? null) }); input.onSound?.('tap')
    },
  }
}
