// scripts/textbook/__tests__/import-options.test.mjs
//
// **write-drain-import 의 옵트인 옵션 — 옵션이 없으면 예전과 똑같아야 한다.**
// 하한(12문장·60어)과 track 'csat_korean' 이 기본값으로 남는지, 낮춘 하한이 표시되는지 박는다.
//
// 실행: cd apps/web && npx vitest run ../../scripts/textbook/__tests__ --root ../..

import { describe, expect, it } from 'vitest'

import { MIN_SENTENCES, MIN_WORDS, parseImportOptions } from '../repaginate.mjs'

describe('parseImportOptions', () => {
  it('옵션이 없으면 기본값 그대로', () => {
    expect(parseImportOptions(['node', 'x', '--band', '3'])).toEqual({
      minSentences: MIN_SENTENCES,
      minWords: MIN_WORDS,
      quizFloorLowered: false,
      track: 'csat_korean',
      slotPrefix: null,
    })
    expect(MIN_SENTENCES).toBe(12)
    expect(MIN_WORDS).toBe(60)
  })

  it('하한을 낮추면 quizFloorLowered', () => {
    const o = parseImportOptions(['--min-sentences', '4', '--min-words', '25'])
    expect(o).toMatchObject({ minSentences: 4, minWords: 25, quizFloorLowered: true })
  })

  it('--no-quiz-floor 는 둘 다 0', () => {
    expect(parseImportOptions(['--no-quiz-floor'])).toMatchObject({
      minSentences: 0,
      minWords: 0,
      quizFloorLowered: true,
    })
  })

  it('track 은 허용 목록만', () => {
    expect(parseImportOptions(['--track', 'low_rung_reading']).track).toBe('low_rung_reading')
    expect(() => parseImportOptions(['--track', 'anything'])).toThrow()
  })

  it('잘못된 수는 거부', () => {
    expect(() => parseImportOptions(['--min-words', '-1'])).toThrow()
    expect(() => parseImportOptions(['--min-sentences', 'abc'])).toThrow()
  })

  it('slot-prefix', () => {
    expect(parseImportOptions(['--slot-prefix', 'lr']).slotPrefix).toBe('lr')
  })
})
