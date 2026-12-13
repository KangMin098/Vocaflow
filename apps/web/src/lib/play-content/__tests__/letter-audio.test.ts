// apps/web/src/lib/play-content/__tests__/letter-audio.test.ts
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LETTERS } from '../letters'

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('')
const publicFile = (url: string) => join(process.cwd(), 'public', url.replace(/^\//, ''))

describe('글자 섬 알파벳 소리', () => {
  it('covers a..z in order with matching cases and audio paths', () => {
    expect(LETTERS.map((entry) => entry.letter)).toEqual(ALPHABET)
    for (const entry of LETTERS) {
      expect(entry.lower).toBe(entry.letter)
      expect(entry.upper).toBe(entry.letter.toUpperCase())
      expect(entry.nameAudio).toBe(`/kids/media/letters/letter-${entry.letter}.wav`)
      expect(entry.wordsAudio).toBe(`/kids/media/letters/letter-${entry.letter}-words.wav`)
    }
  })

  it('has all 52 non-trivial wav files', () => {
    const files = LETTERS.flatMap((entry) => [entry.nameAudio, entry.wordsAudio])
    expect(files).toHaveLength(52)
    for (const url of files) {
      const file = publicFile(url)
      expect(existsSync(file), url).toBe(true)
      expect(statSync(file).size, url).toBeGreaterThan(1000)
    }
  })

  it('uses three distinct keywords led by the letter (x: contains x)', () => {
    for (const entry of LETTERS) {
      expect(new Set(entry.keywords).size, entry.letter).toBe(3)
      for (const word of entry.keywords) {
        if (entry.letter === 'x') expect(word, word).toContain('x')
        else expect(word.startsWith(entry.letter), word).toBe(true)
      }
    }
  })
})
