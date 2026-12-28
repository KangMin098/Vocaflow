// apps/web/src/components/kids/papercut/motion/world/air.ts
// 단계 3 의 공기 — 하루의 때와 날씨를 어느 장면에나 얹는다: 곱하는 빛깔 한 겹, 해와 달, 별, 비와 눈. 홈에서 비가 오면 섬으로 가는 바다에도 비가 온다.
// 때와 날씨는 부모가 넘기거나(setAir) 기기의 시각에서 셈한다. 저장하지 않는다.
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { seeded } from '../core'
import { isCut } from '../cuts'
import type { SceneContext } from '../PixiStage'
import { islandNow } from './ground'
import { timeAt, type HomeTime, type HomeWeather } from './home-plan'

/** 세계의 단계: 섬 1~3 → 1 · 섬 4~5 → 2 · 섬 6 과 열린 바다 → 3 */
export const worldTier = (island = islandNow()): 1 | 2 | 3 => (island >= 6 ? 3 : island >= 4 ? 2 : 1)
export type Air = { time: HomeTime; weather: HomeWeather }
let given: Partial<Air> = {}
/** 홈이 정한 때와 날씨를 넘겨 두면 전환 · 유닛 마침이 이어받는다. 비우면 시각에서 셈하고 맑다 */
export const setAir = (a: Partial<Air>): void => { given = { ...a } }
export const airNow = (): Air => ({ time: given.time ?? timeAt(new Date().getHours()), weather: given.weather ?? 'clear' })

/** 배경에 곱하는 빛깔(글과 단추에는 닿지 않는다). 낮은 흰색 = 그대로 */
export const GRADE: Readonly<Record<HomeTime, number>> = { morning: 0xfff1e2, day: 0xffffff, evening: 0xffccb6, night: 0x7b8ad0 }
const WET: Readonly<Record<HomeWeather, number>> = { clear: 1, breeze: 1, rain: 0.86, snow: 0.98 }
export const gradeOf = (a: Air): number => [16, 8, 0].reduce((o: number, s: number) => o | (Math.round(((GRADE[a.time] >> s) & 255) * WET[a.weather]) << s), 0)
/** 배경보다 덜 물들인다: 섬과 주인공은 어두워도 또렷해야 한다(k = 물드는 만큼) */
export const soften = (c: number, k: number): number => [16, 8, 0].reduce((o: number, s: number) => o | (Math.round(255 - (255 - ((c >> s) & 255)) * k) << s), 0)
/** 섬 6 그림에서 불이 켜지는 창과 길가의 등(그림 안 0~1) · 크기 */
export const ISLE6_LIGHTS = [[0.535, 0.19, 1], [0.325, 0.27, 0.6], [0.735, 0.27, 0.6], [0.51, 0.39, 0.8], [0.33, 0.48, 0.45], [0.4, 0.565, 0.45], [0.61, 0.565, 0.45], [0.7, 0.64, 0.45], [0.585, 0.69, 0.45], [0.32, 0.715, 0.45]] as const
export const isDark = (t: HomeTime): boolean => t === 'evening' || t === 'night'

/** 해나 달 하나와 밤의 별. 하늘 안 좌표로 놓는다 */
export function orbOf(PIXI: SceneContext['PIXI'], light: Texture, a: Air, at: { x: number; y: number; w: number; h: number }): { view: Container; tick: (t: number) => void } {
  const view = new PIXI.Container(), sun = a.time !== 'night', dim = a.weather === 'rain' || a.weather === 'snow' ? 0.14 : 1, rnd = seeded(29), glow = new PIXI.Sprite(light), disc = new PIXI.Graphics(), stars: { g: Graphics; p: number }[] = []
  if (a.time === 'night') for (let i = 0; i < 34; i++) { const g = new PIXI.Graphics(), r = 1.5 + rnd() * 2.8, pts: number[] = []; for (let k = 0; k < 8; k++) { const q = (k * Math.PI) / 4, m = k % 2 ? r * 0.8 : r * 2.1; pts.push(Math.cos(q) * m, Math.sin(q) * m) } g.poly(pts).fill(i % 4 ? 0xfff6d8 : 0xc6d8ff); g.position.set(at.x + (rnd() - 0.5) * at.w, at.y - at.h * 0.3 + rnd() * at.h); view.addChild(g); stars.push({ g, p: rnd() * 6 }) }
  glow.anchor.set(0.5); glow.blendMode = 'add'; glow.scale.set((sun ? 560 : 420) / glow.texture.width); glow.tint = a.time === 'evening' ? 0xffb066 : sun ? 0xffe2a4 : 0xb4ccff; glow.alpha = 0.7 * dim; glow.position.set(at.x, at.y)
  if (sun) { const ray: number[] = []; for (let k = 0; k < 32; k++) { const q = (k * Math.PI) / 16, m = k % 2 ? 50 : 66; ray.push(Math.cos(q) * m, Math.sin(q) * m) } disc.poly(ray).fill(0xffc655).circle(2, 4, 45).fill({ color: 0xa8600c, alpha: 0.25 }).circle(0, 0, 44).fill(0xffe08a) }
  else disc.circle(3, 5, 43).fill({ color: 0x0a1030, alpha: 0.4 }).circle(0, 0, 42).fill(0xfff3d2).circle(-13, -10, 9).fill({ color: 0xd9c9a6, alpha: 0.7 }).circle(12, 9, 12).fill({ color: 0xd9c9a6, alpha: 0.6 })
  disc.position.set(at.x, at.y); disc.alpha = dim; view.addChild(glow, disc)
  return { view, tick: t => { if (sun) disc.rotation = t * 0.04; for (const s of stars) s.g.alpha = dim * (0.55 + 0.45 * Math.sin(t * 1.1 + s.p)) } }
}

/** 비 · 눈 · 바람의 꽃잎. 화면 크기(px)로 내린다 */
export function fallOf(ctx: SceneContext, weather: HomeWeather, n = 1): { view: Container; tick: (t: number, w: number, h: number) => void; thin: () => void; count: () => number; destroy: () => void } {
  const { PIXI } = ctx, view = new PIXI.Container(), rnd = seeded(37), many = Math.round((weather === 'rain' ? 70 : weather === 'snow' ? 54 : weather === 'breeze' ? 12 : 0) * n * (isCut('weather') ? 0.25 : 1)), g = new PIXI.Graphics()
  if (!many) { g.destroy(); return { view, tick: () => undefined, thin: () => undefined, count: () => 0, destroy: () => undefined } }
  if (weather === 'rain') g.roundRect(-1.6, -18, 3.2, 36, 1.6).fill({ color: 0xf2f9ff, alpha: 0.9 }); else if (weather === 'snow') g.circle(0, 0, 5).fill(0xffffff); else g.ellipse(0, 0, 8, 4).fill(0xffb7c0)
  const tex = ctx.app.renderer.generateTexture({ target: g, resolution: 2 }); g.destroy(); let every = 1
  const bits = Array.from({ length: many }, () => { const s: Sprite = new PIXI.Sprite(tex), z = 0.5 + rnd() * 0.9; s.anchor.set(0.5); s.scale.set(z); s.alpha = 0.4 + z * 0.4; view.addChild(s); return { s, z, x: rnd(), y: rnd(), p: rnd() * 6 } }), mod = (v: number, m: number) => ((v % m) + m) % m
  return {
    view, thin: () => { every = 3 }, count: () => Math.ceil(many / every), destroy: () => tex.destroy(true),
    tick(t, w, h) { bits.forEach((o, i) => { o.s.visible = i % every === 0; if (weather === 'rain') { const v = 820 * o.z; o.s.position.set(mod(o.x * w - t * v * 0.16, w + 40) - 20, mod(o.y * h + t * v, h + 60) - 30); o.s.rotation = 0.16 } else if (weather === 'snow') o.s.position.set(mod(o.x * w + Math.sin(t * 0.6 + o.p) * 30 + t * 8, w + 20) - 10, mod(o.y * h + t * 52 * o.z, h + 20) - 10); else { o.s.position.set(mod(o.x * w + t * 140 * o.z, w + 40) - 20, mod(o.y * h * 0.8 + Math.sin(t * 1.4 + o.p) * 50 + t * 20, h)); o.s.rotation = t * 2 + o.p } }) },
  }
}
