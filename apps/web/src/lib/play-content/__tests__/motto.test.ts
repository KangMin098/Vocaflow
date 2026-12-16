// apps/web/src/lib/play-content/__tests__/motto.test.ts
import { describe, expect, it } from 'vitest'
import { COVERAGE, MIN_INVENTORY, MOTTO_SKILLS, STAIR_CAN_DO, STAIRS, countsAsIndependent, isReadyStair, materialReadiness, type BookMaterials } from '../motto'

const q = { promptAudio: '/a.mp3', choices: [{ image: '/x.webp', imageAlt: 'x' }, { image: '/y.webp', imageAlt: 'y' }], answer: '/x.webp' }
const full: BookMaterials = {
  narration: [{ page: 1, audio: '/n.mp3' }],
  page_words: [{ page: 1, text: 'A cat.', words: ['a', 'cat'] }],
  questions: [q, q, q],
  retell: [1, 2, 3].map(n => ({ image: `/r${n}.webp`, imageAlt: 'r', keywords: ['cat'] })),
  patterns: [{ frame: 'I like ___.', slot: ['cats'] }],
  allowed_sentences: ['I like cats.'],
  guardian: { talkKo: '고양이 이야기' },
}

describe('motto 공용 계약', () => {
  it('여섯 계단 × 네 모습 문장이 모두 있다', () => {
    for (const stair of STAIRS) for (const skill of MOTTO_SKILLS) expect(STAIR_CAN_DO[stair][skill].length).toBeGreaterThan(0)
  })
  it('준비 계단: 말하기 1, 쓰기 1~2', () => {
    expect(isReadyStair('speak', 1)).toBe(true)
    expect(isReadyStair('speak', 2)).toBe(false)
    expect(isReadyStair('write', 2)).toBe(true)
    expect(isReadyStair('listen', 1)).toBe(false)
  })
  it('independent 와 unseen 이 모두 참일 때만 근거', () => {
    expect(countsAsIndependent({ independent: true, unseen: true })).toBe(true)
    expect(countsAsIndependent({ independent: true })).toBe(false)
    expect(countsAsIndependent({ independent: false, unseen: true })).toBe(false)
  })
  it('출발값', () => {
    expect(COVERAGE).toEqual({ today: 0.95, independent: 0.98 })
    expect(MIN_INVENTORY).toEqual({ central: 6, today: 45, listenSets: 30, outputTasks: 60 })
  })
  it('일곱 재료 = 중심, 소리·글·질문 = 오늘의 책', () => {
    expect(materialReadiness(full)).toEqual({ central: true, today: true, missing: [] })
    const today = materialReadiness({ narration: full.narration, page_words: full.page_words, questions: full.questions })
    expect(today.central).toBe(false)
    expect(today.today).toBe(true)
    expect(today.missing).toEqual(['retell', 'patterns', 'allowed_sentences', 'guardian'])
    expect(materialReadiness({ ...full, questions: [q, q] }).today).toBe(false)
    expect(materialReadiness({ ...full, patterns: [{ frame: 'I like cats.', slot: ['x'] }] }).central).toBe(false)
  })
})
