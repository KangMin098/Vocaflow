// apps/web/src/lib/dict/__tests__/card-fields.test.ts
import { describe, expect, it } from 'vitest'
import { cardFieldsFor, visibleCardFields } from '../card-fields'

describe('cardFieldsFor', () => {
  it('어린이 구간은 그림·소리·뜻 하나', () => {
    expect(cardFieldsFor('preschool')).toEqual(['image', 'audio', 'meaning_primary'])
    expect(cardFieldsFor('elementary')).toEqual(['image', 'audio', 'meaning_primary'])
  })
  it('중·고등은 뜻 전체·예문·시험 빈출', () => {
    expect(cardFieldsFor('high')).toContain('exam_frequency')
    expect(cardFieldsFor('middle')).not.toContain('image')
  })
  it('일반·미입장은 연어·쓰임새까지', () => {
    expect(cardFieldsFor('general')).toContain('collocations')
    expect(cardFieldsFor(null)).toEqual(cardFieldsFor('general'))
  })
})

describe('visibleCardFields', () => {
  it('값이 없는 필드는 뺀다', () => {
    expect(visibleCardFields('preschool', { image: null, audio: 'a.mp3', meaning_primary: '사과' })).toEqual(['audio', 'meaning_primary'])
    expect(visibleCardFields('high', { audio: '', meanings_all: [], example: 'x', exam_frequency: 0 })).toEqual(['example'])
    expect(visibleCardFields('high', { exam_frequency: 3, collocations: ['a'] })).toEqual(['exam_frequency'])
  })
})
