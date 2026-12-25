// apps/web/src/components/kids/papercut/__tests__/paper-letter-tile-fills.test.ts
// 섬 2 글자 조각 종이 색(28차): 회색 종이 대신 앱의 오린 글자 여섯 색 — 맞게 놓으면 PaperCutWord · 글자 친구와 같은 색 줄.
import { describe, expect, it } from 'vitest'
import { letterTileFills } from '../PaperLetterTiles'
import { CUT_LETTER_PAPERS } from '../PaperCutWord'
import { wordTiles } from '../motion/letters/parts'

const tiles = (letters: string) => [...letters].map(letter => ({ letter }))

describe('letterTileFills', () => {
  it('모든 조각이 여섯 색 가운데 하나다(종이 회색 없음)', () => {
    for (const fill of letterTileFills('cat', tiles('tac'))) expect(CUT_LETTER_PAPERS).toContain(fill)
  })
  it('섞인 조각을 낱말 차례로 놓으면 글자 친구(wordTiles)와 같은 색 줄', () => {
    for (const [word, shuffled] of [['cat', 'tca'], ['ship', 'hspi'], ['sun', 'nus']] as const) {
      const fills = letterTileFills(word, tiles(shuffled))
      const placed = [...word].map(letter => fills[[...shuffled].indexOf(letter)])
      expect(placed).toEqual(wordTiles(word).map(t => t.fill))
    }
  })
  it('같은 글자 둘은 앞 자리부터 · 낱말에 없는 조각은 뒤 자리 색을 이어 쓴다', () => {
    const word = 'egg', fills = letterTileFills(word, tiles('gegx'))
    const expected = wordTiles(word).map(t => t.fill)
    expect(fills.slice(0, 3)).toEqual([expected[1], expected[0], expected[2]])
    expect(CUT_LETTER_PAPERS).toContain(fills[3])
  })
  it('대문자 조각도 같은 자리', () => {
    expect(letterTileFills('cat', tiles('CAT'))).toEqual(letterTileFills('cat', tiles('cat')))
  })
})
