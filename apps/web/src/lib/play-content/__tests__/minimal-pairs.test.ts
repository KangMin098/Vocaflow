// apps/web/src/lib/play-content/__tests__/minimal-pairs.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MINIMAL_PAIRS, minimalPairPractice } from '../minimal-pairs'
import { PLAY_WORDS } from '../words'

describe('소리 짝 귀 훈련', () => {
  it('uses true minimal pairs (same length, exactly one letter different)', () => {
    for (const [a, b] of MINIMAL_PAIRS) expect([a.length === b.length, [...a].filter((c, i) => c !== b[i]).length]).toEqual([true, 1])
  })
  it('only uses reviewed word audio that exists on disk', () => {
    for (const [a, b] of MINIMAL_PAIRS) for (const word of [a, b]) {
      const audio = PLAY_WORDS[word]?.audio
      expect(audio, word).toBeTruthy()
      expect(existsSync(join(process.cwd(), 'public', audio!)), audio).toBe(true)
    }
  })
  it('builds graded listen-find items whose two choices are the pair, the same every time', () => {
    const items = minimalPairPractice('p', '/guide.wav', 5)
    expect(items).toHaveLength(5)
    for (const item of items) {
      if (item.kind !== 'listen-find') throw new Error(item.kind)
      expect(item.choices).toHaveLength(2)
      expect(item.choices.map(word => word.word)).toContain(item.target.word)
    }
    expect(minimalPairPractice('p', '/guide.wav', 5)).toEqual(items)
  })
})
