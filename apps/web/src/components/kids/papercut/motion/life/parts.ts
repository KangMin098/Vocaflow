// apps/web/src/components/kids/papercut/motion/life/parts.ts
// 동작(run · sit · eat)과 가족의 부품. 걸상 · 사과 · 액자: art-src/game/life/make_life.py. 가족은 앱의 낱말 그림(핍과 같은 아홀로틀 가족)을 그대로 배우로 쓴다 — 사람은 나오지 않는다.
import type { Texture } from 'pixi.js'
import type { PartSpec, Sequence } from '../castle/sequence'
import { cutter } from '../home/parts'
import type { SceneContext } from '../PixiStage'
import atlas from './life-atlas.json'
import sequences from './life-sequences.json'

export const LIFE_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export type DoWord = 'run' | 'sit' | 'eat'
/** 몸짓 틀(move-scene.ts)의 낱말 */
export const MOVE_WORDS = ['walk', 'jump', 'swim', 'climb', 'push', 'kick', 'catch', 'sing', 'cry', 'fall', 'drink'] as const
export type MoveWord = (typeof MOVE_WORDS)[number]
export type Kin = 'mom' | 'dad' | 'baby' | 'brother' | 'sister'
export type FamilyWord = Kin | 'family'
export const LIFE_PARTS = {
  kin: { moves: ['step', 'hop', 'gather'], uses: ['learn', 'story', 'event'] },
  frame: { moves: ['close'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>
export const LIFE_CATALOG: Record<string, PartSpec> = { ...LIFE_PARTS, pip: { moves: ['start', 'beat', 'run', 'stride', 'sit', 'stand', 'swing', 'bite', 'cheer'], uses: ['learn', 'story', 'event'] }, line: { moves: ['say'], uses: ['learn', 'event'] } }
export type LifeArt = keyof typeof atlas.frames
export const cutLife = (PIXI: SceneContext['PIXI'], sheet: Texture) => cutter<LifeArt>(PIXI, sheet, atlas)

/** 앱의 family 그림과 같은 넷. sister 는 그 낱말일 때만 함께 선다 */
export const FAMILY: readonly Kin[] = ['dad', 'brother', 'baby', 'mom']
export const kinFor = (word: FamilyWord): readonly Kin[] => (word === 'sister' ? ['dad', 'brother', 'baby', 'sister', 'mom'] : FAMILY)
/** 키(장면 단위): 어른 · 아이 · 아기가 한눈에 갈린다 */
export const TALL: Readonly<Record<Kin, number>> = { dad: 330, mom: 312, brother: 232, sister: 226, baby: 160 }
