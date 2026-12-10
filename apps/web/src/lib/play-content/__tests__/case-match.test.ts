// apps/web/src/lib/play-content/__tests__/case-match.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CASE_LETTERS, caseMatchPractice } from '../case-match'
import { expectedActivityResponse, isKidsAsset } from '@/components/kids/contracts'

describe('대·소문자 짝', () => {
  it('only uses letters whose reviewed sound file exists', () => {
    for (const letter of CASE_LETTERS) expect(existsSync(join(process.cwd(), 'public', `kids/media/curriculum/letter-${letter}.wav`)), letter).toBe(true)
  })
  it('builds valid items with the answer, a look-alike and 3 unique choices', () => {
    const items = caseMatchPractice('c', '/g.wav', 15)
    expect(items).toHaveLength(15)
    for (const item of items) {
      if (item.kind !== 'case-match') throw new Error(item.kind)
      expect(item.letter).toMatch(/^[A-Z]$/)
      expect(item.answer).toBe(item.letter.toLowerCase())
      expect(isKidsAsset(item.letterAudio)).toBe(true)
      expect(item.choices).toHaveLength(3)
      expect(new Set(item.choices.map(choice => choice.letter)).size).toBe(3)
      expect(item.choices.map(choice => choice.letter)).toContain(item.answer)
      expect(expectedActivityResponse(item)).toEqual([item.answer])
    }
    const b = caseMatchPractice('c', '/g.wav', 1)[0]
    if (b.kind === 'case-match') expect(b.choices.map(choice => choice.letter)).toContain('d')
    expect(caseMatchPractice('c', '/g.wav', 5)).toEqual(caseMatchPractice('c', '/g.wav', 5))
  })
})
