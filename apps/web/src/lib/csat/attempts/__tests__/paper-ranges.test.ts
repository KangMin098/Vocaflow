// apps/web/src/lib/csat/attempts/__tests__/paper-ranges.test.ts
import { describe, expect, it } from 'vitest'

import { splitSentences } from '@/lib/csat/passage-skeleton'

import { paperSentenceRanges } from '../paper-ranges'

// 지어낸 글(평가원 지문 아님) — 세 문장
const passage = 'Small habits shape a long day. People rarely notice the first step they take. Yet that step decides where the others go.'
const bounds = splitSentences(passage)
const chars = bounds.map((b) => b.end - b.start)

describe('paperSentenceRanges', () => {
  it('문장 번호를 기기 원문의 글자 범위로 옮긴다', () => {
    expect(bounds).toHaveLength(3)
    const r = paperSentenceRanges(passage, chars, [1])
    expect(r).toHaveLength(1)
    expect(passage.slice(r[0].start, r[0].end)).toContain('People rarely notice')
  })
  it('여러 문장은 앞에서부터, 중복 없이', () => {
    const r = paperSentenceRanges(passage, chars, [2, 0, 2])
    expect(r.map((x) => x.start)).toEqual([bounds[0].start, bounds[2].start])
  })
  it('문제지가 없거나 고른 문장이 없거나 범위 밖이면 빈 배열', () => {
    expect(paperSentenceRanges(null, chars, [0])).toEqual([])
    expect(paperSentenceRanges(passage, chars, [])).toEqual([])
    expect(paperSentenceRanges(passage, [], [0])).toEqual([])
    expect(paperSentenceRanges(passage, chars, [9])).toEqual([])
  })
})
