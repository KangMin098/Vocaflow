// apps/web/src/app/kids/_data/__tests__/word-memory.test.ts
import { describe, expect, it } from 'vitest'
import { receiptEvidence, reviewWords, scoredWords, wordMemory, type WordEvidence } from '../word-memory'
import type { KidsActivity } from '@/components/kids/contracts'

const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n, 1))
const word = (w: string) => ({ word: w, ko: w, audio: `/kids/media/${w}.wav` })
const listen = { id: 'a1', kind: 'listen', target: word('sun'), choices: [word('moon')], instruction: '', instructionAudio: '' } as unknown as KidsActivity
const chant = { id: 'a2', kind: 'chant', words: [word('sun')], instruction: '', instructionAudio: '' } as unknown as KidsActivity

describe('scoredWords / receiptEvidence', () => {
  it('scores only the target of a first-response activity, not the foils', () => {
    expect(scoredWords(listen)).toEqual(['sun'])
    expect(scoredWords(chant)).toEqual([])
  })
  it('ignores assisted and exposure receipts', () => {
    expect(receiptEvidence(listen, { correct: true, assisted: false }, day(0))).toEqual([{ word: 'sun', correct: true, at: day(0) }])
    expect(receiptEvidence(listen, { correct: true, assisted: true }, day(0))).toEqual([])
    expect(receiptEvidence(chant, { correct: null, assisted: false }, day(0))).toEqual([])
  })
})

describe('wordMemory / reviewWords', () => {
  const evidence: WordEvidence[] = [
    { word: 'sun', correct: true, at: day(0) },
    { word: 'moon', correct: false, at: day(0) },
  ]
  it('computes memory from evidence and never reads the future', () => {
    const memory = wordMemory([...evidence, { word: 'star', correct: true, at: day(30) }], day(1))
    expect([...memory.keys()].sort()).toEqual(['moon', 'sun'])
    expect(memory.get('moon')!.lapses + memory.get('moon')!.reviews).toBeGreaterThan(0)
  })
  it('brings a missed word back first and a just-learned word later', () => {
    expect(reviewWords(evidence, day(1)).map(m => m.word)[0]).toBe('moon')
    expect(reviewWords([{ word: 'sun', correct: true, at: day(0) }], day(0))).toEqual([])
    expect(reviewWords([{ word: 'sun', correct: true, at: day(0) }], day(60)).map(m => m.word)).toEqual(['sun'])
  })
  it('remembers that a word was once known even after it fades (cumulative, never shrinks with rest)', () => {
    const twice: WordEvidence[] = [{ word: 'sun', correct: true, at: day(0) }, { word: 'sun', correct: true, at: day(1) }]
    const fresh = wordMemory(twice, day(1)).get('sun')!
    expect(fresh.everKnown).toBe(true)
    const rested = wordMemory(twice, day(120)).get('sun')!
    expect(rested.retrievability).toBeLessThan(0.9)
    expect(rested.everKnown).toBe(true)
    expect(wordMemory([{ word: 'sun', correct: true, at: day(0) }], day(1)).get('sun')!.everKnown).toBe(false)
    expect(wordMemory([{ word: 'sun', correct: false, at: day(0) }, { word: 'sun', correct: false, at: day(1) }], day(1)).get('sun')!.everKnown).toBe(false)
  })
  it('is deterministic and respects the limit', () => {
    const many = ['a', 'b', 'c', 'd'].map(w => ({ word: w, correct: false, at: day(0) }))
    expect(reviewWords(many, day(5), 2)).toEqual(reviewWords(many, day(5), 2))
    expect(reviewWords(many, day(5), 2)).toHaveLength(2)
  })
})

describe('reviewChoiceCount', () => {
  it('gives fading words two pictures and settled words four', async () => {
    const { reviewChoiceCount } = await import('../word-memory')
    expect(reviewChoiceCount({ retrievability: 0.5, reviews: 3, lapses: 0 })).toBe(2)
    expect(reviewChoiceCount({ retrievability: 0.9, reviews: 1, lapses: 1 })).toBe(2)
    expect(reviewChoiceCount({ retrievability: 0.7, reviews: 3, lapses: 0 })).toBe(3)
    expect(reviewChoiceCount({ retrievability: 0.82, reviews: 2, lapses: 0 })).toBe(4)
  })
})
