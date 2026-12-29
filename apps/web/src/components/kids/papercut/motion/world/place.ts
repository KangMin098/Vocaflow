// apps/web/src/components/kids/papercut/motion/world/place.ts
// 새 배경 세 겹(뒤 · 가운데 · 앞)으로 세운 자리. 주인공은 가운데 겹에 선다. 카메라를 옆으로 밀면 겹마다 다른 만큼 움직여 깊이가 난다.
// 그리는 값: 화면을 덮는 겹 하나 + 군데군데 비치는 겹 둘 + 작은 빛 몇 개. 날씨도 물결도 새로 그리지 않는다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { seeded, type Feature } from '../core'
import { isCut } from '../cuts'
import type { SceneContext } from '../PixiStage'
import { GLOWS, PLACE_H, PLACE_W, PLACES, placeUrls, type PlaceName } from './anime'

/** 카메라가 한 칸 갈 때 겹마다 가는 몫. 앞은 빨리, 뒤는 천천히 */
export const DEEP = { back: 0.35, mid: 1, front: 1.75 } as const
/** 겹이 밀려도 가장자리가 비지 않게 더 크게 까는 만큼 */
export const OVER = 1.07
export type Anchor = { /** 화면의 자리 */ x: number; y: number; /** 거기에 올 그림의 자리(판의 화소) */ px: number; py: number }
/** 겹 셋의 배율과 자리. room = 카메라가 한쪽으로 갈 수 있는 화면 화소 */
export function placeFit(w: number, h: number, at?: Anchor): { z: number; x: number; y: number; room: number } {
  const slack = 1.5 // 앞 겹까지 비지 않는 여유
  if (!at) { const z = Math.max((w * OVER) / PLACE_W, h / PLACE_H), x = (w - PLACE_W * z) / 2; return { z, x, y: h - PLACE_H * z, room: Math.min(w * 0.05, (-x / DEEP.front) * 1) } }
  const z = Math.max((at.x * (1 + (OVER - 1) * slack)) / at.px, ((w - at.x) * (1 + (OVER - 1) * slack)) / (PLACE_W - at.px), at.y / at.py, (h - at.y) / (PLACE_H - at.py)), x = at.x - at.px * z; return { z, x, y: at.y - at.py * z, room: Math.min(w * 0.05, Math.min(-x, x + PLACE_W * z - w) / DEEP.front) }
}
export type Place = {
  /** 뒤와 가운데. 사람은 on 에 얹는다(판의 화소로 잰다) */ on: Container
  resize: (w: number, h: number, at?: Anchor) => void
  /** 카메라: -1 왼쪽 끝 · 1 오른쪽 끝 */ look: (v: number) => void
  /** 등대 불을 켠 만큼 0~1 */ beam: (v: number) => void
  tick: (t: number, calm?: number) => void; shed: (f: Feature) => void; toScreen: (px: number, py: number) => { x: number; y: number }; toPlace: (x: number, y: number) => { x: number; y: number }; urls: readonly string[]; destroy: () => void; motes: () => number
}
const LIGHT = '/kids/papercut/world/light.webp'
export async function buildPlace({ PIXI, root, size, reduced }: SceneContext, name: PlaceName, /** 앞 겹을 뺄 때(위에 다른 것이 많은 화면) */ noFront = false): Promise<Place> {
  const urls = [...placeUrls(name).slice(0, noFront ? 2 : 3), LIGHT]; await PIXI.Assets.load(urls); const tex = (u: string) => PIXI.Assets.get<Texture>(u), P = PLACES[name], rnd = seeded(name.length * 7 + name.charCodeAt(name.length - 1))
  const back = new PIXI.Container(), mid = new PIXI.Container(), on = new PIXI.Container(), front = new PIXI.Container(), sheet = (u: string, y: number) => { const s = new PIXI.Sprite(tex(u)); s.y = y; return s }; on.sortableChildren = true
  back.addChild(sheet(urls[0], P.back[0])); mid.addChild(sheet(urls[1], P.mid[0])); if (!noFront) front.addChild(sheet(urls[2], P.front[0])); root.addChild(back, mid, on, front)
  const glow = (to: Container, x: number, y: number, r: number, c: number, a: number): Sprite => { const s = new PIXI.Sprite(tex(LIGHT)); s.anchor.set(0.5); s.blendMode = 'add'; s.tint = c; s.alpha = a; s.width = s.height = r * 2; s.position.set(x, y); to.addChild(s); return s }
  const glows = isCut('glow') ? [] : (GLOWS[name] ?? []).map((g, i) => ({ g, i, s: glow(g.lamp || g.y > 500 ? mid : back, g.x, g.y, g.r, 0xffd58a, 0.3) }))
  // 햇빛에 뜬 티끌: 그림 위로 천천히 오른다
  const motes = Array.from({ length: reduced || isCut('weather') ? 0 : 12 }, () => ({ s: glow(on, 0, 0, 7 + rnd() * 9, 0xfff0c0, 0.5), x: rnd() * PLACE_W, y: 520 + rnd() * 700, v: 8 + rnd() * 14, p: rnd() * 6 })); for (const m of motes) m.s.zIndex = 9000
  let F = { z: 1, x: 0, y: 0, room: 0 }, cam = 0, lit = 0, thin = false
  const lay = () => { for (const [c, d] of [[back, DEEP.back], [mid, DEEP.mid], [on, DEEP.mid], [front, DEEP.front]] as const) { c.scale.set(F.z); c.position.set(F.x - cam * F.room * d, F.y) } }
  const resize = (w: number, h: number, at?: Anchor) => { F = placeFit(w, h, at); lay() }; const s0 = size(); resize(s0.w, s0.h)
  return {
    on, urls, resize, look(v) { cam = Math.max(-1, Math.min(1, reduced ? 0 : v)); lay() }, beam(v) { lit = v }, shed(f) { if (f === 'particles') { thin = true; for (const m of motes) m.s.visible = false } }, motes: () => (thin ? 0 : motes.length),
    toScreen: (px, py) => ({ x: mid.x + px * F.z, y: F.y + py * F.z }), toPlace: (x, y) => ({ x: (x - mid.x) / F.z, y: (y - F.y) / F.z }),
    tick(t, calm = 1) {
      const T = reduced ? 0 : t; for (const { g, i, s } of glows) { s.alpha = (0.26 + 0.07 * Math.sin(T * 1.1 + i * 2)) + (g.lamp ? 0.6 * lit : 0); s.width = s.height = g.r * 2 * (1 + (g.lamp ? 0.7 * lit : 0)) }
      if (!thin) for (const m of motes) { const u = (T * m.v + m.y) % 760; m.s.position.set(m.x + Math.sin(T * 0.5 + m.p) * 40, 1240 - u); m.s.alpha = 0.55 * Math.sin((Math.PI * u) / 760) * (0.6 + 0.4 * Math.sin(T * 1.7 + m.p)) }
      if (!reduced) { front.skew.x = Math.sin(T * 0.8) * 0.004 * calm; front.x = F.x - cam * F.room * DEEP.front + Math.tan(front.skew.x) * PLACE_H * F.z } // 앞의 풀과 밧줄은 땅에 붙은 채 조금 기운다
    }, destroy() {},
  }
}
