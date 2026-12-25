// apps/web/src/lib/play-content/__tests__/voice-words.test.ts
import { describe, expect, it } from 'vitest'
import words from '../voice-g1-words.json'
import index from '../voice-g1.json'
import { voiceHashIndex, withWordIndex, wordClipSrc } from '../voice'

const base = { revision: 'voice-g1', swap: {}, cheers: {} }
const wordFile = { revision: 'voice-g1', word: { 'word/more': '/kids/media/voice-g1/word/more.wav' }, sha256: { 'word/more': 'a'.repeat(64) } }

describe('voice-g1 낱말 색인(voice-g1-words.json)', () => {
  it('같은 판이면 낱말 맵과 sha256 을 합친다', () => {
    const v = withWordIndex(base, wordFile)
    expect(wordClipSrc('word/more', v)).toBe('/kids/media/voice-g1/word/more.wav')
    expect(wordClipSrc('word/give', v)).toBeNull()
    expect(voiceHashIndex(v).sha256?.['word/more']).toBe('a'.repeat(64))
  })
  it('voice-g1.json 의 같은 키가 먼저다', () => {
    const v = withWordIndex({ ...base, word: { 'word/more': '/x.wav' } }, wordFile)
    expect(wordClipSrc('word/more', v)).toBe('/x.wav')
  })
  it('판이 다르거나 비어 있으면 그대로 둔다', () => {
    expect(withWordIndex(base, { ...wordFile, revision: 'voice-g2' })).toBe(base)
    expect(withWordIndex(base, { revision: 'voice-g1', word: {}, sha256: {} })).toBe(base)
  })
  it('들어 있는 파일은 판이 같고 낱말 클립 주소 · sha256 이 짝지어 있다', () => {
    expect(words.revision).toBe((index as { revision: string }).revision)
    const w = words.word as Record<string, string>
    const s = words.sha256 as Record<string, string>
    expect(Object.keys(s).sort()).toEqual(Object.keys(w).sort())
    for (const [id, src] of Object.entries(w)) {
      expect(id).toMatch(/^word\/[^\s/]+$/)
      expect(src.startsWith(`/kids/media/${words.revision}/word/`)).toBe(true)
      expect(s[id]).toMatch(/^[0-9a-f]{64}$/)
    }
  })
})
