// apps/web/src/components/csat/theater/__tests__/paper-lure.test.ts
// 대조 지문 표시 재현(walk-b5 s18) — 근거 문장에 분홍 + 빨간 밑줄이 겹치고 끌린 구절에는 표시가 없던 결함
import { describe, expect, it } from 'vitest'

import { toneParts } from '../ItemPaper'
import { englishPhrases, lureRanges } from '../paper-lure'

const passage = 'Dear Ben Harper, My name is Reese. We recently saw a video. Every year, we gather together all of the best\nbaseball hitters from Tuscanyville for a homerun competition. It is a very popular event in our community, and we would like to ask you to join the competition this year. You would be an excellent participant.'
const s3 = { start: passage.indexOf('Every'), end: passage.indexOf(' It is') }
const s4 = { start: passage.indexOf('It is'), end: passage.indexOf(' You would') }
const tempting = ['선지의 대회·참가 선수라는 명사가 지문의 homerun competition, best baseball hitters 와 그대로 겹쳐서, 3번 문장 we gather together all of the best baseball hitters 를 선수 명단 발표로 읽게 된다.']

describe('끌린 구절 자리(lureRanges)', () => {
  it('끌린 까닭이 인용한 가장 긴 구절을 지문(줄바꿈 무시)에서 찾아 그 부분만 — 끌린 선지 자리가 정답 문장이어도 근거와 겹치지 않는다', () => {
    expect(englishPhrases(tempting[0])[0]).toBe('we gather together all of the best baseball hitters')
    const r = lureRanges({ passage, tempting, lureSentences: [s4], answer: [s4] })
    expect(r).toHaveLength(1)
    expect(passage.slice(r[0].start, r[0].end)).toBe('we gather together all of the best\nbaseball hitters')
  })
  it('구절을 못 찾으면 끌린 선지 문장 전체(근거 부분은 뺀다)', () => {
    expect(lureRanges({ passage, tempting: ['겹치는 명사 때문'], lureSentences: [s3], answer: [s4] })).toEqual([s3])
    expect(lureRanges({ passage, tempting: [], lureSentences: [s4], answer: [s4] })).toEqual([])
  })
})

describe('한 자리에 표시 하나(toneParts 우선순위)', () => {
  it('근거 초록 > 끌린 빨강 > 내 짚음 옅은 테', () => {
    const parts = toneParts('abcdefghij', 0, 10, { answer: [{ start: 0, end: 4 }], lure: [{ start: 2, end: 7 }], mine: [{ start: 0, end: 10 }], flash: [], flashKey: 0 })
    expect(parts.map((p) => [p.text, p.answer, p.lure, p.mine])).toEqual([
      ['ab', true, false, false],
      ['cd', true, false, false],
      ['efg', false, true, false],
      ['hij', false, false, true],
    ])
  })
})
