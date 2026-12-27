// apps/web/src/lib/play-factory/__tests__/read-aloud-words.test.ts
import { describe, expect, it } from 'vitest'
import { meaningLemmas } from '../read-aloud-words'

describe('meaningLemmas — 굽은 따옴표 · 줄임꼴 풀기', () => {
  it('굽은 따옴표(’ ‘ ʼ)는 곧은 따옴표와 같다', () => {
    expect(meaningLemmas(['We don’t jump. Pip‘s cat. Itʼs fun.'])).toEqual(meaningLemmas(["We don't jump. Pip's cat. It's fun."]))
  })
  it('줄임꼴은 기능어가 아니다 — 풀어서 뜻 낱말 부분만 남긴다', () => {
    // don't → do(기능어) + not · Pip's → pip · It's → it + is(기능어)
    expect(meaningLemmas(["We don't jump. Pip's cat. It's fun."])).toEqual(['not', 'jump', 'pip', 'cat', 'fun'])
    expect(meaningLemmas(['We won’t go. Let’s run.'])).toEqual(['will', 'not', 'go', 'let', 'us', 'run'])
  })
})
