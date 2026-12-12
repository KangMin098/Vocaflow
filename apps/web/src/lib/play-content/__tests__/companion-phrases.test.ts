// apps/web/src/lib/play-content/__tests__/companion-phrases.test.ts
import { describe, expect, it } from 'vitest'
import { COMPANION_PHRASES, learnedPhrases, phraseFor } from '../companion-phrases'
import { COMPANIONS } from '../companions'

const words = (en: string) => en.split(/\s+/).length

describe('동료의 영어 한 마디 — 단계가 오를수록 말이 길어진다', () => {
  it('모든 동료가 5단계 말을 갖고, 마지막 말이 첫 말보다 길다', () => {
    for (const companion of COMPANIONS) {
      const phrases = COMPANION_PHRASES[companion.id]
      expect(phrases).toHaveLength(5)
      expect(words(phrases[4].en)).toBeGreaterThan(words(phrases[0].en))
      for (const phrase of phrases) { expect(phrase.en.trim()).not.toBe(''); expect(phrase.ko.trim()).not.toBe('') }
    }
  })

  it('지금 단계까지만 배우고, 쓰다듬으면 최근 말부터 차례로 돈다', () => {
    expect(learnedPhrases('sera', 0)).toEqual([])
    expect(phraseFor('sera', 0, 1)).toBeNull()
    expect(learnedPhrases('sera', 3)).toHaveLength(3)
    const p = COMPANION_PHRASES.sera
    expect([1, 2, 3, 4].map(n => phraseFor('sera', 3, n)?.en)).toEqual([p[2].en, p[1].en, p[0].en, p[2].en])
  })
})
