// apps/web/src/components/kids/papercut/motion/__tests__/word-motion.test.ts
import { describe, expect, it } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { ISLAND1_WORD_MOTION, WORD_MOTIONS, wordCount, wordMotion } from '../word-motion'

function islandWords(): string[] {
  const seen = new Set<string>()
  const visit = (x: unknown) => {
    if (!x || typeof x !== 'object') return
    const o = x as Record<string, unknown>
    if (typeof o.word === 'string' && typeof o.ko === 'string') seen.add(o.word)
    for (const v of Object.values(o)) visit(v)
  }
  visit(buildIslandOne())
  return [...seen]
}

describe('word motion tags (canon §6 row: island-1 words)', () => {
  it('tags every island-1 word with a known tag, none at most 30%', () => {
    const words = islandWords()
    expect(words.length).toBe(74)
    for (const w of words) expect(WORD_MOTIONS).toContain(ISLAND1_WORD_MOTION[w])
    const none = words.filter(w => wordMotion(w) === 'none').length
    expect(none / words.length).toBeLessThanOrEqual(0.3)
  })
  it('counts numbers and defaults unknown words to none', () => {
    expect(wordCount('three')).toBe(3)
    expect(wordMotion('zebra')).toBe('none')
  })
})
