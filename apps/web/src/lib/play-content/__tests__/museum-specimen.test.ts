// apps/web/src/lib/play-content/__tests__/museum-specimen.test.ts
import { describe, expect, it } from 'vitest'
import { SPECIMEN_COLORS, SPECIMEN_NUMBERS, SPECIMEN_TOPICS, TOPIC_ENTRY_COUNT, TOPIC_OF, specimenCaption, specimenOf, topicWords } from '../museum-specimen'
import { PLAY_WORDS } from '../words'

describe('낱말 박물관 표본 분류', () => {
  it('한 낱말은 한 분류에만 있고, 그림이 있는 낱말·색·수 낱말과 겹치지 않는다', () => {
    expect(TOPIC_OF.size).toBe(TOPIC_ENTRY_COUNT)
    for (const word of TOPIC_OF.keys()) {
      expect(word).toMatch(/^[a-z][a-z' -]*$/)
      expect(PLAY_WORDS[word]).toBeUndefined()
      expect(SPECIMEN_COLORS[word]).toBeUndefined()
      expect(word in SPECIMEN_NUMBERS).toBe(false)
    }
    for (const topic of SPECIMEN_TOPICS) expect(topicWords(topic.id).length).toBeGreaterThanOrEqual(10)
    expect(TOPIC_OF.get('ice cream')).toBe('food')
  })
  it('뜻이 갈리는 낱말은 분류하지 않고 중립 낱말 카드로 둔다(틀린 그림 금지)', () => {
    for (const word of ['fly', 'watch', 'wave', 'letter', 'light', 'present', 'bat', 'ring', 'glasses', 'close', 'like', 'fall', 'march', 'may'])
      expect(specimenOf(word)).toEqual({ kind: 'card', word })
  })
  it('그림 → 색 견본 → 숫자 → 주제 표본 → 낱말 카드 → 빈 칸 순으로 정한다', () => {
    expect(specimenOf('cat')).toEqual({ kind: 'picture', word: 'cat' })
    expect(specimenOf(' Zebra ')).toEqual({ kind: 'topic', word: 'zebra', topic: 'animal', label: '동물' })
    expect(specimenOf('purple')).toEqual({ kind: 'color', word: 'purple', hex: SPECIMEN_COLORS.purple })
    expect(specimenOf('twenty')).toEqual({ kind: 'number', word: 'twenty', value: 20 })
    expect(specimenOf('zero')).toEqual({ kind: 'number', word: 'zero', value: 0 })
    expect(specimenOf('quokka')).toEqual({ kind: 'card', word: 'quokka' })
    expect(specimenOf('')).toEqual({ kind: 'blank' })
  })
  it('진열품 설명: 뜻이 있으면 뜻, 아니면 분류 표본·낱말 카드', () => {
    expect(specimenCaption('cat')).toBe('고양이')
    expect(specimenCaption('bus')).toBe('탈것 표본')
    expect(specimenCaption('purple')).toBe('색깔 표본')
    expect(specimenCaption('twenty')).toBe('20')
    expect(specimenCaption('quokka')).toBe('낱말 카드')
    expect(specimenCaption('')).toBeNull()
  })
})
