// apps/web/src/components/kids/papercut/game-art/__tests__/word-art.test.ts
import { describe, expect, it } from 'vitest'
import { wordArt, wordArtComplete } from '../word-art'
import { ISLAND1_WORD_MOTION } from '../../motion/word-motion'

const all = Object.fromEntries(Object.keys(ISLAND1_WORD_MOTION).map(w => [w, `/kids/papercut/words/${w}.webp`]))

describe('섬 1 낱말 그림 표(3차 §1)', () => {
  it('74낱말이 모두 있어야 완성 — 하나라도 빠지면 미완성(섞어 보이지 않는다)', () => {
    expect(Object.keys(all)).toHaveLength(74)
    expect(wordArtComplete(all)).toBe(true)
    const missing: Record<string, string> = { ...all }
    delete missing.sun
    expect(wordArtComplete(missing)).toBe(false)
    expect(wordArtComplete({ ...all, cat: '' })).toBe(false)
  })

  it('스위치 켬 + 표 완성일 때만 새 그림, 아니면 null(발행 자료의 옛 그림 그대로)', () => {
    expect(wordArt('sun', true, all, true)).toBe('/kids/papercut/words/sun.webp')
    expect(wordArt('Sun', true, all, true)).toBe('/kids/papercut/words/sun.webp')
    expect(wordArt('sun', false, all, true)).toBeNull()
    expect(wordArt('sun', true, all, false)).toBeNull()
    expect(wordArt('giraffe', true, all, true)).toBeNull()
    expect(wordArt(undefined, true, all, true)).toBeNull()
  })
})
