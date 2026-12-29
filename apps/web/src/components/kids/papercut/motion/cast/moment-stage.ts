// apps/web/src/components/kids/papercut/motion/cast/moment-stage.ts
// 자라는 장면과 친구를 만나는 장면이 같이 쓰는 무대: 그 단계의 홈 · 크기 맞춤 · 박자. 뒤는 한 장으로 찍어 두고 다시 그리지 않는다.
import type { Sprite, Texture } from 'pixi.js'
import { fitStage, type Fit } from '../castle/gate-scene'
import type { Group } from '../grow/cast'
import type { SceneContext } from '../PixiStage'
import type { PlaceName } from '../world/anime'
import { buildPlace } from '../world/place'
import { groundPair } from '../world/ground'
import { buildHomeScene } from '../world/home-scene'

const P = '/kids/papercut', SKY = `${P}/weather/sky-bg.webp`, FIELD = `${P}/weather/field.webp`
export const FLOOR = 690
/** 새 결의 배경 한 장: 발을 디딜 점(그림의 화소). 주면 종이 홈을 세우지 않는다. bush = 친구가 숨는 덤불 */
export type Backdrop = { url: string; at: readonly [number, number]; bush?: string }
export async function momentStage(ctx: SceneContext, tier: Group, onFit: (f: Fit) => void, back?: Backdrop, /** 새 주인공이 설 세 겹의 자리 */ where?: PlaceName) {
  if (back) return plainStage(ctx, onFit, back)
  if (where) return placeStage(ctx, onFit, where)
  const { PIXI, root, size } = ctx, hill = new PIXI.Container(), place = await buildHomeScene({ ...ctx, root: hill }, { tier, marks: 0, time: 'day', clear: true }).catch(() => null)
  await PIXI.Assets.load([SKY, FIELD]); const tex = (u: string) => PIXI.Assets.get<Texture>(u), { sky, field } = groundPair(PIXI, tex(SKY), tex(FIELD)), world = new PIXI.Container(); world.sortableChildren = true; root.addChild(sky, field, hill, world); sky.visible = field.visible = !place
  const haze = new PIXI.Graphics().rect(0, 0, 10, 10).fill(0xf6fbff); haze.alpha = 0.3; if (place) hill.addChild(haze)
  let shot: { s: Sprite; t: Texture } | null = null
  const print = (w: number, h: number) => { if (!place) return; shot?.s.destroy(); shot?.t.destroy(true); hill.visible = true; const r = ctx.app.renderer, t = r.generateTexture({ target: hill, frame: new PIXI.Rectangle(0, 0, w, h), resolution: r.resolution }); hill.visible = false; shot = { t, s: new PIXI.Sprite(t) }; root.addChildAt(shot.s, 0) }
  const resize = (w: number, h: number) => { const f = fitStage(w, h); world.scale.set(f.scale); world.position.set(f.x, f.y); const y = f.y + 470 * f.scale; let z = Math.max(w / 1500, h / 900, f.scale); if (y - 558 * z > 0) z = y / 558; if (y + 342 * z < h) z = Math.max(z, (h - y) / 342); for (const s of [sky, field]) { s.scale.set(z); s.position.set(w / 2, y) } place?.resize?.(w, h); haze.scale.set(w / 10, h / 10); print(w, h); onFit(f) }
  const s0 = size(); resize(s0.w, s0.h)
  return { world, resize, urls: [SKY, FIELD, ...(place?.urls ?? [])], destroy() { shot?.t.destroy(true); place?.destroy?.() }, /** 발밑 그늘 */ shade: (h: number) => new PIXI.Graphics().ellipse(0, 0, h * 0.24, h * 0.035).fill({ color: 0x2c4a1c, alpha: 0.28 }) }
}
/** 세 겹의 자리. 카메라가 아주 천천히 오가 깊이가 보인다 */
async function placeStage(ctx: SceneContext, onFit: (f: Fit) => void, where: PlaceName) {
  const { PIXI, root, size } = ctx, place = await buildPlace(ctx, where), world = new PIXI.Container(); world.sortableChildren = true; root.addChildAt(world, root.getChildIndex(place.on) + 1); let t = 0, last = { w: 0, h: 0 }
  const resize = (w: number, h: number) => { last = { w, h }; const f = fitStage(w, h); place.resize(w, h, { x: f.x + 640 * f.scale, y: f.y + FLOOR * f.scale, px: 1010, py: 1040 }); world.scale.set(f.scale); world.position.set(f.x, f.y); onFit(f) }; const s0 = size(); resize(s0.w, s0.h)
  world.onRender = () => { t += 1 / 60; if (last.w) { place.look(0.5 * Math.sin(t * 0.22)); place.tick(t) } }
  return { world, resize, urls: [...place.urls], destroy() { world.onRender = () => undefined }, shade: (h: number) => new PIXI.Graphics().ellipse(0, 0, h * 0.27, h * 0.036).fill({ color: 0x5a2c3a, alpha: 0.16 }).ellipse(0, 0, h * 0.2, h * 0.025).fill({ color: 0x4a2230, alpha: 0.2 }) }
}
async function plainStage(ctx: SceneContext, onFit: (f: Fit) => void, back: Backdrop) {
  const { PIXI, root, size } = ctx; await PIXI.Assets.load([back.url]); const s = new PIXI.Sprite(PIXI.Assets.get<Texture>(back.url)), world = new PIXI.Container(); world.sortableChildren = true; root.addChild(s, world)
  // 디딜 점을 바닥에 맞추고, 가장자리가 비지 않을 만큼만 키운다
  const resize = (w: number, h: number) => { const f = fitStage(w, h), t = s.texture, X = f.x + 640 * f.scale, Y = f.y + FLOOR * f.scale, [ax, ay] = back.at, z = Math.max(X / ax, (w - X) / (t.width - ax), Y / ay, (h - Y) / (t.height - ay)); s.scale.set(z); s.position.set(X - ax * z, Y - ay * z); world.scale.set(f.scale); world.position.set(f.x, f.y); onFit(f) }
  const s0 = size(); resize(s0.w, s0.h)
  return { world, resize, urls: [back.url], destroy() {}, shade: (h: number) => new PIXI.Graphics().ellipse(0, 0, h * 0.27, h * 0.036).fill({ color: 0x6b3a2a, alpha: 0.16 }).ellipse(0, 0, h * 0.2, h * 0.025).fill({ color: 0x5a2c2a, alpha: 0.2 }) }
}
/** 말하는 토막 안인가 */
export type Talk = { now: () => number; talk: readonly (readonly [number, number])[] }
export const speaking = (t: Talk | null): boolean => { if (!t) return false; const n = t.now(); return t.talk.some(([a, b]) => n >= a && n < b) }
