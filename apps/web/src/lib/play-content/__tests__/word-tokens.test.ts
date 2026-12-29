// apps/web/src/lib/play-content/__tests__/word-tokens.test.ts
import { describe, expect, it } from 'vitest'
import { expandContraction, knowledgeWords, normalizeQuotes, surfaceWords } from '../word-tokens'

describe('normalizeQuotes', () => {
  it('’ ‘ ʼ 를 곧은 \' 로', () => {
    expect(normalizeQuotes('don’t I‘m itʼs')).toBe("don't I'm it's")
  })
})

describe('surfaceWords — 읽기 양(줄임꼴 한 낱말)', () => {
  it('굽은 따옴표도 곧은 따옴표와 같다 · don’t 는 한 낱말', () => {
    expect(surfaceWords('I don’t see Pip‘s hat. Itʼs fun.')).toEqual(surfaceWords("I don't see Pip's hat. It's fun."))
    expect(surfaceWords('I don’t run.')).toEqual(['i', "don't", 'run'])
    expect(surfaceWords("couldn't've o'clock")).toEqual(["couldn't've", "o'clock"])
  })
})

describe('expandContraction — 앎 판정(줄임꼴 풀기)', () => {
  it.each([
    ["don't", ['do', 'not']],
    ["can't", ['can', 'not']],
    ["won't", ['will', 'not']],
    ["isn't", ['is', 'not']],
    ["didn't", ['did', 'not']],
    ["it's", ['it', 'is']],
    ["that's", ['that', 'is']],
    ["i'm", ['i', 'am']],
    ["you're", ['you', 'are']],
    ["we'll", ['we', 'will']],
    ["i've", ['i', 'have']],
    ["i'd", ['i', 'would']],
    ["let's", ['let', 'us']],
    ["pip's", ['pip']],
    ["couldn't've", ['could', 'not', 'have']],
    ["o'clock", ["o'clock"]],
    ['run', ['run']],
  ])('%s → %j', (word, parts) => {
    expect(expandContraction(word)).toEqual(parts)
  })
  it('대문자·굽은 따옴표도 같게 · 빈 값은 빈 배열', () => {
    expect(expandContraction('Don’t')).toEqual(['do', 'not'])
    expect(expandContraction('')).toEqual([])
  })
})

describe('knowledgeWords', () => {
  it('굽은 따옴표 = 곧은 따옴표 · 줄임꼴은 낱말마다 따로', () => {
    expect(knowledgeWords('I can’t see Pip’s hat.')).toEqual(knowledgeWords("I can't see Pip's hat."))
    expect(knowledgeWords("I can't see Pip's hat. Let's go!")).toEqual(['i', 'can', 'not', 'see', 'pip', 'hat', 'let', 'us', 'go'])
  })
})

describe('어드민 known-ratio.mjs 의 옮겨 둔 규칙과 같다', () => {
  it('같은 글이면 같은 앎 판정 낱말', async () => {
    const mod = (await import('../../../../../../scripts/play/own-stories/known-ratio.mjs')) as { tokens: (text: string) => string[] }
    for (const text of ['I don’t see Pip‘s hat. Itʼs fun.', "We won't go. Let's run! I'm here, you're there, I've got it, I'd go.", "couldn't've o'clock Shan't AIN'T y'all"]) {
      expect(mod.tokens(text)).toEqual(knowledgeWords(text))
    }
  })
})
