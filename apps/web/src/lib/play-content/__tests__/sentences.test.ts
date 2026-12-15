// apps/web/src/lib/play-content/__tests__/sentences.test.ts
import { describe, expect, it } from 'vitest'
import { activeSentence, defaultReadMode, echoPauseMs, sentenceWords, splitSentences, wordKey } from '../sentences'

describe('sentences', () => {
  it('splits page text into sentences, keeping closing quotes', () => {
    expect(splitSentences('2 fish in the pool, 3 more fish make it a school. How many fish?')).toEqual(['2 fish in the pool, 3 more fish make it a school.', 'How many fish?'])
    expect(splitSentences('"Run!" said Cat.  No end')).toEqual(['"Run!"', 'said Cat.', 'No end'])
    expect(splitSentences('   ')).toEqual([])
  })
  it('tokenizes words and normalizes keys', () => {
    expect(sentenceWords('How many fish?')).toEqual(['How', 'many', 'fish?'])
    expect(wordKey('"Fish?"')).toBe('fish')
    expect(wordKey("can't,")).toBe("can't")
  })
  it('lights the whole page without timings, the matching sentence with timings', () => {
    expect(activeSentence(null, 3)).toBe(-1)
    expect(activeSentence([{ start: 0, end: 2 }, { start: 2, end: 4 }], 2.5)).toBe(1)
    expect(activeSentence([{ start: 0, end: 2 }], 9)).toBeNull()
  })
  it('echo pause is 1.3× the clip, or estimated from words', () => {
    expect(echoPauseMs(2, 5, 1.3)).toBe(2600)
    expect(echoPauseMs(null, 4, 1.3)).toBe(2340)
  })
  it('island defaults: 1–2 listen, 3–4 together, 5–6 alone', () => {
    expect([1, 2, 3, 4, 5, 6].map(defaultReadMode)).toEqual(['listen', 'listen', 'together', 'together', 'alone', 'alone'])
  })
})
