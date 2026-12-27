// apps/web/src/components/kids/papercut/motion/color/parts.ts
// 색 무대의 부품 — 칠할 것은 흰 종이 그림(color-atlas)이고 색은 곱해 입힌다. 그림 만드는 법: art-src/game/color/make_color.py
import type { PartSpec } from '../castle/sequence'
import atlas from './color-atlas.json'

export type ColorArt = keyof typeof atlas.frames
export const COLOR_ATLAS = atlas
export const COLOR_PARTS = {
  brush: { moves: ['raise'], uses: ['learn', 'story', 'event'] },
  paint: { moves: ['sweep'], uses: ['learn', 'story', 'transition'] },
  things: { moves: ['hop'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const COLOR_CATALOG: Record<string, PartSpec> = { ...COLOR_PARTS, pip: { moves: ['cheer'], uses: ['learn', 'story', 'event'] }, line: { moves: ['say'], uses: ['learn', 'event'] } }

/** 색은 앱의 낱말 그림(물감 자국)에서 뽑은 그 색이다. white 는 칠해도 달라지지 않아 만들지 않는다 */
export const COLORS = { red: 0xef2325, blue: 0x1f63d6, green: 0x66ab1b, yellow: 0xfccd0c, orange: 0xfa6b09, pink: 0xfa789e, brown: 0x8a4f30, black: 0x35353a } as const
export type ColorWord = keyof typeof COLORS
export const COLOR_WORDS = Object.keys(COLORS) as ColorWord[]
/** 칠하는 셋: 서로 다른 물건이라야 같은 것은 색뿐이다 */
export const THINGS = [{ art: 'cup', x: 530, h: 176 }, { art: 'car', x: 780, h: 178 }, { art: 'balloon', x: 1040, h: 260 }] as const
/** 물감 물결의 앞 가장자리: 높이 y 에서 x 가 얼마나 앞서는가 */
export const edge = (y: number, phase: number) => 26 * Math.sin(y / 46 + phase) + 13 * Math.sin(y / 19 - phase * 1.7)
