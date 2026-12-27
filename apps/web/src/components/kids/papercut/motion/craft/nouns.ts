// apps/web/src/components/kids/papercut/motion/craft/nouns.ts
// 어떤 낱말이 「몸에 붙일 수 있는 이름씨」인가. 새 목록을 만들지 않고 등록표(registry.json)의 틀에서 읽는다: 물건 · 먹을 것 · 입는 것 · 동물 · 탈것 · 악기 · 곳.
import { meaningEntry } from '../registry'
export type NounKind = 'hat' | 'pack' | 'pal' | 'thing'
const HATS = new Set(['hat', 'cap', 'helmet', 'crown']), PACKS = new Set(['bag', 'backpack']), SCENES = new Set(['item', 'ride', 'snack', 'beast', 'tune', 'wear', 'meal', 'animal', 'food', 'oven', 'door']), SLOTS = new Set(['item', 'snack', 'ride', 'beast', 'wear', 'place'])
/** 그림이 물건 하나가 아니라 사람 · 일이라 몸에 붙이지 않는 것 */
const NOT = new Set(['police', 'prince', 'princess', 'ghost', 'part', 'model', 'soccer', 'pet', 'uniform'])
const EXTRA: Readonly<Record<string, NounKind>> = { sun: 'thing', moon: 'thing', star: 'thing', tree: 'thing', bed: 'thing' }
export function nounKind(word: string): NounKind | null {
  const w = word.toLowerCase(); if (HATS.has(w)) return 'hat'; if (PACKS.has(w)) return 'pack'; if (NOT.has(w)) return null; if (EXTRA[w]) return EXTRA[w]
  const e = meaningEntry(w); if (!e) return null
  if (e.scene === 'animal' || e.scene === 'beast' || e.template === 'beast') return 'pal'
  return SCENES.has(e.scene) || (e.scene === 'slot' && !!e.template && SLOTS.has(e.template)) ? 'thing' : null
}
