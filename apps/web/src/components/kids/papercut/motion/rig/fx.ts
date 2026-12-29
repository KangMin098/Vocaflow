// apps/web/src/components/kids/papercut/motion/rig/fx.ts
// 그린 효과 열둘(빛 고리 · 자람 · 먼지 · 물보라 …) — 256칸 그림을 초당 열두 장 넘긴다. 장 수와 기준점은 fx.json 이 정본이다. 쓰는 장면만 제 것을 올린다(하나에 풀어서 3~4MB).
import type { Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import data from './fx.json'

export type FxName = keyof typeof data
type Info = { n: number; at: readonly [number, number] | readonly number[]; loop?: boolean }
export const FX = data as unknown as Readonly<Record<FxName, Info>>
export const FX_CELL = 256, FX_FPS = 12
export const fxUrl = (n: FxName): string => `/kids/papercut/anime/fx/${n}.webp`
/** 단발 하나가 도는 초 */
export const fxLast = (n: FxName): number => FX[n].n / FX_FPS
/** 지난 초에 보일 장. 아직이거나 끝났으면 -1. hold 는 마지막 장을 붙들고 있는다(색 번짐) */
export function fxFrame(n: FxName, t: number, hold = false): number {
  if (!(t >= 0)) return -1; const i = Math.floor(t * FX_FPS + 1e-6), F = FX[n]
  return F.loop ? i % F.n : i < F.n ? i : hold ? F.n - 1 : -1
}
export type Fx = { view: Sprite; /** t 초째의 장을 보인다. 음수면 숨는다 */ show: (t: number, hold?: boolean) => void }
/** size 는 한 칸을 그릴 크기(장면 단위). 그림이 아직 없으면 아무것도 그리지 않는다 */
export function fx(PIXI: SceneContext['PIXI'], name: FxName, size: number): Fx {
  const F = FX[name], cells: Texture[] = [], view = new PIXI.Sprite(PIXI.Texture.EMPTY); view.label = `fx-${name}`; view.anchor.set(F.at[0] / FX_CELL, F.at[1] / FX_CELL); view.visible = false
  const cell = (i: number): Texture | null => { if (cells[i]) return cells[i]; const t = PIXI.Assets.get<Texture>(fxUrl(name)); return t ? (cells[i] = new PIXI.Texture({ source: t.source, frame: new PIXI.Rectangle((i % 4) * FX_CELL, Math.floor(i / 4) * FX_CELL, FX_CELL, FX_CELL) })) : null }
  return { view, show(t, hold) { const i = fxFrame(name, t, hold), c = i < 0 ? null : cell(i); view.visible = !!c; if (c) { view.texture = c; const z = size / FX_CELL; view.scale.set(Math.sign(view.scale.x || 1) * z, z) } } }
}
