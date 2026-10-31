// apps/web/src/components/pairflip/cue-safe-board.ts
import type { PairFlipMockWord } from './mock-data'

const normalizeCue = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()

/** Keep original display/IDs; hidden POS never disambiguates identical visible cues. */
export function selectCueSafePairs(source: readonly PairFlipMockWord[], pairCount: number): PairFlipMockWord[] {
  const words = new Set<string>()
  const meanings = new Set<string>()
  const ids = new Set<string>()
  const selected: PairFlipMockWord[] = []
  for (const pair of source) {
    const word = normalizeCue(pair.word)
    const meaning = normalizeCue(pair.meaning)
    if (!pair.pairId.trim() || !word || !meaning || ids.has(pair.pairId) || words.has(word) || meanings.has(meaning)) continue
    selected.push(pair)
    ids.add(pair.pairId)
    words.add(word)
    meanings.add(meaning)
    if (selected.length === pairCount) break
  }
  return selected.length === pairCount ? selected : []
}

/** Value identity also catches in-place mutation; equivalent rerenders keep the session. */
export function pairFlipPoolIdentity(source: readonly PairFlipMockWord[], level: string, mode: string): string {
  return JSON.stringify([level, mode, source.map(p => [p.pairId, p.word, p.meaning, p.partOfSpeech, p.phonetic])])
}
