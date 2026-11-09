// apps/web/src/lib/dictation/__tests__/scoring-normalize.test.ts
// smart 채점 정규화 — 같은 낱말을 기호 모양(둥근 따옴표 · 인용 따옴표 · 말줄임표) 때문에 반점 · 오답으로 매기지 않는다.
import { describe, expect, it } from 'vitest'

import { scoreSentence } from '../scoring'

describe('smart 채점 — 기호 모양 차이는 정답', () => {
  it('둥근 아포스트로피 원문 · 곧은 입력(축약 펼치기까지)', () => {
    expect(scoreSentence('I don’t know.', "i don't know", 'smart').accuracy).toBe(100)
    expect(scoreSentence("I don't know.", 'I do not know', 'smart').accuracy).toBe(100)
    expect(scoreSentence('It’s late.', 'it is late', 'smart').accuracy).toBe(100)
  })

  it('둥근 큰따옴표 · 인용 작은따옴표 · 말줄임표', () => {
    expect(scoreSentence('“Hello,” she said.', 'hello she said', 'smart').accuracy).toBe(100)
    expect(scoreSentence("'Yes,' he said.", 'yes he said', 'smart').accuracy).toBe(100)
    expect(scoreSentence('Wait… what?', 'wait what', 'smart').accuracy).toBe(100)
  })

  it('대시(– —) · 점 셋(...) 은 낱말 사이 공백 — 앞뒤 낱말이 한 토큰으로 붙어 오답 둘이 되지 않는다', () => {
    const em = scoreSentence('It was late—and cold.', 'it was late and cold', 'smart')
    expect(em.accuracy).toBe(100)
    expect(em.wordResults.map((w) => w.expected)).toEqual(['it', 'was', 'late', 'and', 'cold'])
    expect(scoreSentence('It was late – and cold.', 'it was late and cold', 'smart').accuracy).toBe(100)
    expect(scoreSentence('Wait...what?', 'wait what', 'smart').accuracy).toBe(100)
    // 학습자가 대시를 그대로 쳐도 같다
    expect(scoreSentence('It was late—and cold.', 'It was late—and cold.', 'smart').accuracy).toBe(100)
  })

  it('하이픈 낱말 · 숫자는 그대로 한 토큰', () => {
    expect(scoreSentence('A well-known man in 1999.', 'a well-known man in 1999', 'smart').accuracy).toBe(100)
    expect(scoreSentence('A well-known man.', 'a well known man', 'smart').accuracy).toBeLessThan(100)
  })

  it('낱말이 다르면 여전히 감점 · 대소문자 무시 · 누락은 0', () => {
    const r = scoreSentence('The cat sat.', 'the cat', 'smart')
    expect(r.accuracy).toBeCloseTo(66.67, 1)
    expect(r.wordResults.map((w) => w.status)).toEqual(['correct', 'correct', 'missing'])
  })

  it('strict 는 기호까지 그대로 비교한다', () => {
    expect(scoreSentence('I don’t know.', "I don't know.", 'strict').accuracy).toBeLessThan(100)
  })
})
