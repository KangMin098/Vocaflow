// apps/web/src/components/kids/papercut/game-art/__tests__/word-art.test.ts
import { describe, expect, it } from 'vitest'
import { wordArt, wordArtComplete, wordArtMissing, wordArtScreen } from '../word-art'
import { ISLAND1_WORD_MOTION } from '../../motion/word-motion'

const all = Object.fromEntries(Object.keys(ISLAND1_WORD_MOTION).map(w => [w, `/kids/papercut/words/${w}.webp`]))
const noSmall: Record<string, string> = { ...all }
delete noSmall.small

describe('섬 1 낱말 그림 표(3차 §1)', () => {
  it('74낱말 완성 여부와 빠진 낱말', () => {
    expect(Object.keys(all)).toHaveLength(74)
    expect(wordArtComplete(all)).toBe(true)
    expect(wordArtMissing(all)).toEqual([])
    expect(wordArtComplete(noSmall)).toBe(false)
    expect(wordArtMissing(noSmall)).toEqual(['small'])
    expect(wordArtComplete({ ...all, cat: '' })).toBe(false)
  })

  it('낱말 하나: 스위치 켬 + 표에 있을 때만 새 그림, 아니면 null(발행 자료의 옛 그림 그대로)', () => {
    expect(wordArt('sun', true, all)).toBe('/kids/papercut/words/sun.webp')
    expect(wordArt('Sun', true, all)).toBe('/kids/papercut/words/sun.webp')
    expect(wordArt('sun', false, all)).toBeNull()
    expect(wordArt('small', true, noSmall)).toBeNull()
    expect(wordArt('giraffe', true, all)).toBeNull()
    expect(wordArt(undefined, true, all)).toBeNull()
  })

  it('한 화면: 보기가 모두 있을 때만 새 그림 — 하나라도 빠지면 화면 전체 옛 그림(섞지 않는다)', () => {
    expect(wordArtScreen(['big', 'Cat', 'sun'], true, noSmall)).toEqual({ big: all.big, cat: all.cat, sun: all.sun })
    expect(wordArtScreen(['big', 'small', 'sun'], true, noSmall)).toBeNull()
    expect(wordArtScreen(['big', 'small'], true, all)).toEqual({ big: all.big, small: all.small })
    expect(wordArtScreen(['big', 'cat'], false, all)).toBeNull()
    expect(wordArtScreen([], true, all)).toBeNull()
    expect(wordArtScreen(['big', undefined], true, all)).toBeNull()
  })
})
