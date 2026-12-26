// apps/web/src/components/kids/papercut/motion/weather/parts.ts
// 날씨 부품(소재 ⑧) — 그림은 한 장(weather-atlas)에서 오린다. 그림 만드는 법: art-src/game/weather/make_weather.py
import type { Sprite, Texture } from 'pixi.js'
import type { PartSpec } from '../castle/sequence'
import type { SceneContext } from '../PixiStage'
import atlas from './weather-atlas.json'

export type WeatherArt = keyof typeof atlas.frames
export const WEATHER_PARTS = {
  sky: { moves: ['clear', 'grey', 'night', 'snowy'], uses: ['learn', 'story', 'growth'] },
  clouds: { moves: ['part', 'come'], uses: ['learn', 'story', 'transition'] },
  light: { moves: ['rise'], uses: ['learn', 'story', 'growth'] },
  stars: { moves: ['lower'], uses: ['learn', 'story', 'growth'] },
  rain: { moves: ['fall'], uses: ['learn', 'story', 'event'] },
  snow: { moves: ['fall'], uses: ['learn', 'story', 'event'] },
  wind: { moves: ['blow'], uses: ['learn', 'story', 'event'] },
  flowers: { moves: ['open'], uses: ['learn', 'growth', 'story'] },
} as const satisfies Record<string, PartSpec>
export const WEATHER_CATALOG: Record<string, PartSpec> = {
  ...WEATHER_PARTS,
  pip: { moves: ['look', 'cheer', 'umbrella', 'near', 'jump-back', 'shiver'], uses: ['learn', 'story', 'event'] },
  thing: { moves: ['steam', 'frost'], uses: ['learn', 'story'] },
  line: { moves: ['say'], uses: ['learn', 'event'] },
}
export type WeatherKit = { unit: number; sprite: (name: WeatherArt, ax?: number, ay?: number) => Sprite; used: () => WeatherArt[] }
export function makeWeatherKit(PIXI: SceneContext['PIXI'], sheet: Texture): WeatherKit {
  const tex = {} as Record<WeatherArt, Texture>, used = new Set<WeatherArt>()
  for (const [n, f] of Object.entries(atlas.frames) as [WeatherArt, { x: number; y: number; w: number; h: number }][]) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
  return {
    unit: 1 / atlas.scale, used: () => [...used],
    sprite(name, ax = 0.5, ay = 0.5) {
      used.add(name)
      const f = atlas.frames[name], s = new PIXI.Sprite(tex[name]), pad = f.pad * atlas.scale
      s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h); s.scale.set(1 / atlas.scale)
      return s
    },
  }
}
