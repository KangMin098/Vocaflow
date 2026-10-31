// apps/web/src/components/pairflip/__tests__/cue-safe-board.test.ts
import { describe, expect, it } from 'vitest'
import { pairFlipPoolIdentity, selectCueSafePairs } from '../cue-safe-board'
import type { PairFlipMockWord } from '../mock-data'

const pool = (count: number): PairFlipMockWord[] => Array.from({ length: count }, (_, i) => ({ pairId: `p${i}`, word: `word${i}`, meaning: `meaning${i}` }))
describe('PairFlip distinguishable visible cues', () => {
  it.each([4, 5, 6, 8, 10])('keeps exactly configured %i pairs, original objects/content/IDs', count => {
    const source = pool(15)
    const selected = selectCueSafePairs(source, count)
    expect(selected).toHaveLength(count)
    selected.forEach((p, i) => expect(p).toBe(source[i]))
  })
  it('scans beyond an ambiguous prefix instead of truncating first', () => {
    const ambiguous = pool(4).map(p => ({ ...p, meaning: 'same', partOfSpeech: 'adj' }))
    const source = [...ambiguous, ...pool(4).map(p => ({ ...p, pairId: `later${p.pairId}`, word: `later${p.word}` }))]
    expect(selectCueSafePairs(source, 4).map(p => p.pairId)).toEqual(['p0', 'laterp0', 'laterp1', 'laterp2'])
  })
  it('identical visible meanings are unsafe regardless of hidden ID or POS', () => {
    expect(selectCueSafePairs(pool(4).map((p, i) => ({ ...p, meaning: 'same', partOfSpeech: i % 2 ? 'noun' : 'verb' })), 4)).toEqual([])
  })
  it('normalizes case and whitespace on both visible fronts', () => {
    const source = pool(4)
    source[1].word = `  ${source[0].word.toUpperCase()}  `
    expect(selectCueSafePairs(source, 4)).toEqual([])
    source[1].word = 'other'
    source[1].meaning = ` ${source[0].meaning.toUpperCase()} `
    expect(selectCueSafePairs(source, 4)).toEqual([])
    const multi = pool(4); multi[0].meaning = 'two words'; multi[1].meaning = ' TWO \n words '
    expect(selectCueSafePairs(multi, 4)).toEqual([])
  })
  it('rejects empty visible fields/ID and duplicate actual IDs without mutating source', () => {
    for (const field of ['word', 'meaning', 'pairId'] as const) {
      const source = pool(4); source[0][field] = '  '
      expect(selectCueSafePairs(source, 4)).toEqual([])
    }
    const source = pool(4); source[1].pairId = source[0].pairId
    const before = JSON.stringify(source)
    expect(selectCueSafePairs(source, 4)).toEqual([]); expect(JSON.stringify(source)).toBe(before)
  })
  it('value identity is stable for equal props and detects mutated source/config', () => {
    const source = pool(4)
    const identity = pairFlipPoolIdentity(source, 'easy', 'word_meaning')
    expect(pairFlipPoolIdentity(structuredClone(source), 'easy', 'word_meaning')).toBe(identity)
    expect(pairFlipPoolIdentity(source, 'hard', 'word_meaning')).not.toBe(identity)
    source[0].meaning = 'changed'
    expect(pairFlipPoolIdentity(source, 'easy', 'word_meaning')).not.toBe(identity)
  })
})
