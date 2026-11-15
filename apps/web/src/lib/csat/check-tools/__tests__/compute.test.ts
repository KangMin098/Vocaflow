// apps/web/src/lib/csat/check-tools/__tests__/compute.test.ts
import { describe, expect, it } from 'vitest'

import { estimateKnownShare, READING_REQUIRED_BY_BASIS, readingSpeedFact, sentenceCheckFact, VOCAB_FIXED, VOCAB_STRATA, VOCAB_WEIGHTS, type VocabStratumAnswers } from '../compute'

const sheet = (correct: number[], asked = [6, 8, 8, 5, 4, 5], dontKnow?: number[]): VocabStratumAnswers[] =>
  VOCAB_STRATA.map((s, i) => ({ stratum: s.id, asked: asked[i], correct: correct[i], dontKnow: dontKnow?.[i] }))

describe('기준값', () => {
  it('지문 토큰의 몫을 다 더하면 1 이다(기능어 · 고유명사 · 층 · 1만 밖 · 목록 밖)', () => {
    const sum = VOCAB_STRATA.reduce((s, x) => s + x.weight, 0) + VOCAB_FIXED.functionWords + VOCAB_FIXED.properNouns + VOCAB_FIXED.beyond10k + VOCAB_FIXED.offList
    expect(sum).toBeCloseTo(1, 3)
  })
})

describe('기준별 가중치', () => {
  it('기준마다 몫의 합이 1 이다 · 기준을 주지 않으면 평가원 · 고1 기준은 1천 내용어의 몫이 더 크다', () => {
    for (const b of ['kice', 'hakpyeong_g1', 'hakpyeong_g2', 'hakpyeong_g3'] as const) {
      const sum = Object.values(VOCAB_WEIGHTS[b]).reduce((s, x) => s + x, 0)
      expect(sum).toBeCloseTo(1, 2)
    }
    const k = estimateKnownShare(sheet([6, 8, 4, 2, 1, 0]))
    const g1 = estimateKnownShare(sheet([6, 8, 4, 2, 1, 0]), 4, 'hakpyeong_g1')
    expect(k.basis).toBe('kice')
    expect(g1.basis).toBe('hakpyeong_g1')
    // 같은 응답이라도 고1 지문은 흔한 낱말의 몫이 커서 아는 비율이 더 높게 나온다
    expect(g1.estimate).toBeGreaterThan(k.estimate)
    expect(READING_REQUIRED_BY_BASIS.hakpyeong_g1.wpmReadOnce.median).toBeLessThan(READING_REQUIRED_BY_BASIS.kice.wpmReadOnce.median)
  })
})

describe('estimateKnownShare', () => {
  it('전부 맞히면 묻지 않은 몫(1만 밖 · 목록 밖)만 빠진 값이고, 위 끝은 1 이다', () => {
    const e = estimateKnownShare(sheet([6, 8, 8, 5, 4, 5]))
    expect(e.status).toBe('ok')
    expect(e.estimate).toBeCloseTo(1 - VOCAB_FIXED.beyond10k - VOCAB_FIXED.offList, 3)
    expect(e.high).toBe(1)
    expect(e.low).toBeLessThan(e.estimate)
    expect(e.asked).toBe(36)
  })
  it('전부 틀려도 기능어 · 고유명사 몫은 남는다 · 찍기 보정으로 층의 아는 비율은 0 아래로 가지 않는다', () => {
    const e = estimateKnownShare(sheet([0, 0, 0, 0, 0, 0]))
    expect(e.estimate).toBeCloseTo(VOCAB_FIXED.functionWords + VOCAB_FIXED.properNouns, 3)
    expect(e.perStratum.every((s) => s.known === 0)).toBe(true)
  })
  it('찍기 보정 — 4지에서 8개 중 5개 맞고 3개 틀리면 아는 비율은 (5 − 3/3) / 8 = 0.5 · 「모르겠어요」 는 틀림에 넣지 않는다', () => {
    const guess = estimateKnownShare(sheet([6, 5, 8, 5, 4, 5]))
    expect(guess.perStratum.find((s) => s.stratum === 'b2k')?.known).toBeCloseTo(0.5, 6)
    const honest = estimateKnownShare(sheet([6, 5, 8, 5, 4, 5], undefined, [0, 3, 0, 0, 0, 0]))
    expect(honest.perStratum.find((s) => s.stratum === 'b2k')?.known).toBeCloseTo(5 / 8, 6)
    // 층별 사실 — 맞힌 수 · 「모르겠어요」 수 · 틀린 수를 그대로 싣는다(학습지도가 「8개 중 5개」 를 말하는 재료)
    expect(honest.perStratum.find((s) => s.stratum === 'b2k')).toMatchObject({ asked: 8, correct: 5, dontKnow: 3, wrong: 0 })
    expect(guess.perStratum.find((s) => s.stratum === 'b2k')).toMatchObject({ asked: 8, correct: 5, dontKnow: 0, wrong: 3 })
  })
  it('오차 폭 — 36문항이면 표본 오차만 수 %p 이고, 1k 내용어를 놓칠수록 넓어진다(95 와 98 을 가르지 못한다)', () => {
    const steady = estimateKnownShare(sheet([6, 7, 6, 3, 2, 1]))
    expect(steady.samplingHalfWidth).toBeGreaterThan(0.03)
    expect(steady.samplingHalfWidth).toBeLessThan(0.12)
    const shaky = estimateKnownShare(sheet([4, 7, 6, 3, 2, 1]))
    expect(shaky.samplingHalfWidth).toBeGreaterThan(steady.samplingHalfWidth)
    expect(steady.high - steady.low).toBeGreaterThan(0.03) // 98 − 95 = 3%p 보다 넓다
  })
  it('문항이 없는 층이 있으면 추정하지 않는다고 표시한다', () => {
    expect(estimateKnownShare(sheet([6, 8, 8, 5, 4, 5]).slice(0, 4)).status).toBe('insufficient')
    expect(estimateKnownShare([]).status).toBe('insufficient')
  })
})

describe('readingSpeedFact', () => {
  it('이해 확인을 다 맞힌 지문만으로 속도를 낸다 · 둘이면 지문별 폭을 함께 준다', () => {
    const f = readingSpeedFact([{ words: 160, seconds: 80, questions: 2, correct: 2 }, { words: 150, seconds: 60, questions: 2, correct: 2 }])
    expect(f.wpm).toBe(Math.round((310 * 60) / 140))
    expect(f.range).toEqual({ min: 120, max: 150 })
    expect(f.passagesUsed).toBe(2)
    expect(f.required.wpmReadOnce.median).toBe(100)
  })
  it('확인 문항을 틀린 지문 · 말이 안 되는 시간(자리 비움 · 넘김)은 빼고, 남는 지문이 없으면 속도를 말하지 않는다', () => {
    const one = readingSpeedFact([{ words: 160, seconds: 80, questions: 2, correct: 1 }, { words: 150, seconds: 60, questions: 2, correct: 2 }])
    expect(one).toMatchObject({ wpm: 150, passagesUsed: 1, passagesTimed: 2, range: null })
    expect(readingSpeedFact([{ words: 160, seconds: 4, questions: 2, correct: 2 }, { words: 150, seconds: 900, questions: 2, correct: 2 }]).wpm).toBeNull()
    expect(readingSpeedFact([]).wpm).toBeNull()
  })
})

describe('sentenceCheckFact', () => {
  it('n 중 k 와 윌슨 구간 — 6~8문장 묶음은 폭이 넓다', () => {
    const f = sentenceCheckFact('R3-L2', 8, 6)
    expect(f).toMatchObject({ cell: 'R3-L2', asked: 8, correct: 6 })
    expect(f.low).toBeGreaterThan(0.38)
    expect(f.low).toBeLessThan(0.45)
    expect(f.high).toBeGreaterThan(0.9)
    expect(sentenceCheckFact('R3-L2', 0, 0)).toMatchObject({ asked: 0, low: 0, high: 1 })
  })
})
