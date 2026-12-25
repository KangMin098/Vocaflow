// apps/web/src/components/kids/papercut/motion/letters/parts.ts
// 글자 친구(소재 ⑤) — 두꺼운 종이 글자. 얼굴은 없다. 글자는 그림이 아니라 진짜 글자이고(WordBuild 의 SVG), 여기에는 무대 부품만 있다.
// 그림 만드는 법: art-src/game/letters/make_letters.py
import type { Sprite, Texture } from 'pixi.js'
import type { PartSpec } from '../castle/sequence'
import type { SceneContext } from '../PixiStage'
import atlas from './letters-atlas.json'

export type LettersArt = keyof typeof atlas.frames
export const LETTERS_PARTS = {
  letter: { moves: ['wake', 'leave', 'arrive'], uses: ['learn', 'story', 'growth'] },
  letters: { moves: ['join', 'dance'], uses: ['learn', 'story', 'transition'] },
  card: { moves: ['turn', 'hide'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const LETTERS_CATALOG: Record<string, PartSpec> = {
  ...LETTERS_PARTS,
  pip: { moves: ['look', 'cheer'], uses: ['learn', 'story', 'event'] },
  line: { moves: ['say'], uses: ['learn', 'event'] },
}

/** 소리의 성격 → 몸짓. 짧게 터지는 소리는 톡 튀고, 길게 나는 소리는 옆으로 늘고, 모음은 둥글게 커진다.
 *  낱소리 녹음은 없다(글자 이름 녹음뿐). 그래서 글자가 깨어날 때 아무 소리도 내지 않는다. */
export type Move = 'pop' | 'long' | 'round'
const LONG = new Set(['f', 'h', 'l', 'm', 'n', 'r', 's', 'v', 'w', 'y', 'z', 'sh', 'th', 'ng', 'ph', 'wh', 'ss', 'll', 'ff'])
export const isVowel = (unit: string) => /^[aeiou]+$/.test(unit)
export const moveOf = (unit: string): Move => (isVowel(unit) ? 'round' : LONG.has(unit) ? 'long' : 'pop')

/** 바뀐 조각 하나의 자리. 하나만 다르지 않으면 null(그 짝에는 이 장면을 쓰지 않는다) */
export function swapAt(from: readonly string[], to: readonly string[]): number | null {
  if (from.length !== to.length) return null
  const diff = to.flatMap((u, i) => (u === from[i] ? [] : [i]))
  return diff.length === 1 ? diff[0] : null
}
/** 조각의 너비 → 가운데를 맞춘 자리. gap = 사이 벌림 */
export function layoutX(widths: readonly number[], gap: number, center: number): number[] {
  const total = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, widths.length - 1)
  let x = center - total / 2
  return widths.map(w => { const c = x + w / 2; x += w + gap; return c })
}

export type LettersKit = { unit: number; sprite: (name: LettersArt, ax?: number, ay?: number) => Sprite; used: () => LettersArt[] }
export function makeLettersKit(PIXI: SceneContext['PIXI'], sheet: Texture): LettersKit {
  const tex = {} as Record<LettersArt, Texture>, used = new Set<LettersArt>()
  for (const [n, f] of Object.entries(atlas.frames) as [LettersArt, { x: number; y: number; w: number; h: number }][]) tex[n] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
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
