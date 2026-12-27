// apps/web/src/lib/play-factory/__tests__/book-ladder.test.ts
import { describe, expect, it } from 'vitest'

import { buildBookLadder, lemmatize, tokenizeText } from '../book-ladder'

const book = (id: string, text: string) => ({ id, tokens: tokenizeText(text) })

describe('lemmatize', () => {
  const vocab = new Set(['run', 'jump', 'stop', 'hop', 'baby', 'box', 'like', 'cry', 'make', 'bus', 'moth', 'flow', 'for', 'eve', 'mango', 'giraffe'])
  const is = (w: string) => vocab.has(w)
  it('groups irregular and regular inflections onto a known base', () => {
    expect(['run', 'runs', 'ran', 'running'].map((w) => lemmatize(w, is))).toEqual(['run', 'run', 'run', 'run'])
    expect(['jumped', 'stopped', 'hopping', 'babies', 'boxes', 'liked', 'cried', 'making', 'mangoes', 'giraffes'].map((w) => lemmatize(w, is))).toEqual(['jump', 'stop', 'hop', 'baby', 'box', 'like', 'cry', 'make', 'mango', 'giraffe'])
    expect(['was', 'children', 'feet', 'went'].map((w) => lemmatize(w, is))).toEqual(['be', 'child', 'foot', 'go'])
  })
  it('leaves words alone when the base is unknown or would change meaning', () => {
    expect(['mother', 'flower', 'forest', 'evening', 'bus', 'zebras'].map((w) => lemmatize(w, is))).toEqual(['mother', 'flower', 'forest', 'evening', 'bus', 'zebras'])
  })
})

describe('tokenizeText', () => {
  it('소문자·소유격 제거·곡선 따옴표', () => {
    expect(tokenizeText("The Cat's hat! Don’t RUN.")).toEqual(['the', 'cat', 'hat', 'do', 'not', 'run'])
  })
  it('굽은 따옴표(’ ‘ ʼ)는 곧은 따옴표와 같다 · 줄임꼴은 풀어서', () => {
    expect(tokenizeText('I can‘t. Itʼs Pip’s.')).toEqual(tokenizeText("I can't. It's Pip's."))
    expect(tokenizeText("I can't. It's Pip's.")).toEqual(['i', 'can', 'not', 'it', 'is', 'pip'])
  })
})

describe('buildBookLadder', () => {
  it('새 낱말이 적은 책부터, 앞 책 낱말 위에 얹는다', () => {
    const r = buildBookLadder(
      [book('c', 'a big red dog runs fast'), book('a', 'a dog'), book('b', 'a big dog')],
      { known: ['a'] },
    )
    expect(r.steps.map((s) => s.id)).toEqual(['a', 'b', 'c'])
    expect(r.steps.map((s) => s.newWords)).toEqual([['dog'], ['big'], ['fast', 'red', 'runs']])
    expect(r.steps[2].cumulativeKnown).toBe(6)
    expect(r.steps[2].cumulativeNew).toBe(5)
  })

  it('같은 수면 id 순서로 결정적', () => {
    const r = buildBookLadder([book('y', 'cat'), book('x', 'dog')])
    expect(r.steps.map((s) => s.id)).toEqual(['x', 'y'])
  })

  it('8개 넘는 책은 다리 필요', () => {
    const r = buildBookLadder([book('long', 'one two three four five six seven eight nine'), book('short', 'zero')])
    expect(r.steps.find((s) => s.id === 'long')?.needsBridge).toBe(true)
    expect(r.steps.find((s) => s.id === 'short')?.needsBridge).toBe(false)
    expect(buildBookLadder([book('e', 'one two three four five six seven eight')]).steps[0].needsBridge).toBe(false)
  })

  it('한 권에만 나오는 낱말과 3권 이상 낱말을 센다(시작 낱말·이름 제외)', () => {
    const r = buildBookLadder(
      [book('1', 'the cat Ravi'), book('2', 'the cat sun'), book('3', 'the cat moon')],
      { known: ['the'], ignore: ['Ravi'] },
    )
    expect(r.singleBookWords).toEqual(['moon', 'sun'])
    expect(r.wordBookCounts.get('cat')).toBe(3)
    expect(r.wordBookCounts.has('the')).toBe(false)
    expect(r.wordBookCounts.has('ravi')).toBe(false)
    expect(r.reviewEligibleCount).toBe(1)
  })

  it('빈 묶음', () => {
    expect(buildBookLadder([]).steps).toEqual([])
  })
})
