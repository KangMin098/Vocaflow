// apps/web/src/lib/play-content/__tests__/press-word-clip.test.ts
// 들으며 읽기 낱말 누름이 공용 낱말 색인(voice-g1-words.json)까지 찾는다(28차): 책 판 → 쓰인 꼴 → 기본형 → 없음.
import { describe, expect, it } from 'vitest'
import words from '../voice-g1-words.json'
import { pressWordClip, withWordIndex, wordClipSrc } from '../voice'

const v = withWordIndex({ revision: 'voice-g1', swap: {}, cheers: {}, word: { 'word/read@b1': '/book-read.wav' } }, {
  revision: 'voice-g1',
  word: { 'word/read': '/read.wav', 'word/see': '/see.wav', "word/you've": '/youve.wav' },
  sha256: {},
})
const look = (id: string) => wordClipSrc(id, v)

describe('pressWordClip', () => {
  it('책 판이 먼저다', () => {
    expect(pressWordClip('read', 'Read', 'b1', look)).toBe('/book-read.wav')
    expect(pressWordClip('read', 'Read', 'b2', look)).toBe('/read.wav')
  })
  it('쓰인 꼴(소문자 · 문장부호 뺌 · 굽은 따옴표) 다음 기본형', () => {
    expect(pressWordClip('you', 'You’ve,', 'b2', look)).toBe('/youve.wav')
    expect(pressWordClip('see', 'sees', 'b2', look)).toBe('/see.wav')
  })
  it('없으면 null — 문장 소리로 넘어간다', () => {
    expect(pressWordClip('zebra', 'Zebras!', 'b2', look)).toBeNull()
    expect(pressWordClip('x', '—', 'b2', look)).toBeNull()
  })
  it('실제 색인의 낱말이 책 판 없이도 잡힌다', () => {
    const [id, src] = Object.entries(words.word as Record<string, string>)[0]
    const w = id.slice('word/'.length)
    expect(pressWordClip(w, w.toUpperCase(), 'no-such-book')).toBe(src)
  })
})
