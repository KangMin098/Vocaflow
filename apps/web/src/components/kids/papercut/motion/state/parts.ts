// apps/web/src/components/kids/papercut/motion/state/parts.ts
// 상태 낱말(기분 · 크기)의 부품 — 새 그림이 없다. 핍은 몸 무대의 조각, 풍선 · 컵 · 자동차는 색 무대의 흰 종이 그림에 색을 입혀 쓴다.
import type { Container, Texture } from 'pixi.js'
import type { PartSpec } from '../castle/sequence'
import { COLOR_ATLAS, COLORS, type ColorWord } from '../color/parts'
import type { SceneContext } from '../PixiStage'

export type FeelWord = 'happy' | 'sad'
export type SizeWord = 'big' | 'small'
export const STATE_PARTS = {
  balloon: { moves: ['come', 'leave'], uses: ['learn', 'story', 'event'] },
  face: { moves: ['feel'], uses: ['learn', 'story', 'event'] },
  pairs: { moves: ['pick'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const STATE_CATALOG: Record<string, PartSpec> = { ...STATE_PARTS, pip: { moves: ['hop', 'size'], uses: ['learn', 'story', 'event'] }, line: { moves: ['say'], uses: ['learn', 'event'] } }

/** 크기만 다른 세 쌍: 그림도 색도 같다. h = 큰 것의 키, 작은 것은 그 0.38 배 */
export const SMALL = 0.38
export const PAIRS = [
  { art: 'cup', color: 'red', h: 180, big: 424, small: 556 },
  { art: 'balloon', color: 'yellow', h: 280, big: 712, small: 858 },
  { art: 'car', color: 'blue', h: 150, big: 1024, small: 1206 },
] as const satisfies readonly { art: 'cup' | 'balloon' | 'car'; color: ColorWord; h: number; big: number; small: number }[]

/** 색 입은 종이 물건. 원점은 바닥 가운데, h = 장면 단위 키 */
export function paperThing(PIXI: SceneContext['PIXI'], sheet: Texture, art: 'cup' | 'balloon' | 'car', color: ColorWord, h: number): Container {
  const box = new PIXI.Container(), k = COLOR_ATLAS.scale
  const layer = (name: typeof art | `${typeof art}Trim`) => { const f = COLOR_ATLAS.frames[name], pad = f.pad * k, s = new PIXI.Sprite(new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })); s.anchor.set(0.5, (f.h - pad) / f.h); s.scale.set(1 / k); box.addChild(s); return s }
  layer(art).tint = COLORS[color]
  const trim = layer(`${art}Trim`), f = COLOR_ATLAS.frames[art]; if (art === 'balloon') trim.alpha = 0.5
  box.scale.set(h / (f.h / k - 2 * f.pad))
  return box
}
