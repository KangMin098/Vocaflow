// apps/web/src/components/csat/bundle/__tests__/caption-sentences.test.ts
//
// 자막 한 문장씩(지시문 9 §2) — 문장 끝에서 자르고, 「 」 속말 안은 자르지 않고, 영어 토막은 그 문장에 붙는다.
import { describe, expect, it } from 'vitest'

import { captionSentences } from '../caption-sentences'

const ko = (text: string) => ({ lang: 'ko-KR', text })
const en = (text: string) => ({ lang: 'en-US', text })
const texts = (r: ReturnType<typeof captionSentences>) => r.map((s) => s.segs.map((g) => g.text).join(' '))

describe('captionSentences', () => {
  it('네 문장 큐 → 네 줄, 시간은 글자 수에 비례하고 합이 큐 길이', () => {
    const r = captionSentences([ko('여기 다섯 번째 문장. 비 단락 끝이에요. 그 요구를 누가 받아? 에이 단락 머리예요.')], 8000)
    expect(texts(r)).toEqual(['여기 다섯 번째 문장.', '비 단락 끝이에요.', '그 요구를 누가 받아?', '에이 단락 머리예요.'])
    expect(Math.round(r.reduce((n, s) => n + s.ms, 0))).toBe(8000)
  })

  it('속말 안 마침표에서 자르지 않고, 영어 토막은 그 문장에 붙는다', () => {
    const r = captionSentences([ko('「빈칸은 이미 있는 말. 그렇죠」 하고 읽어요. 머리는'), en('This means'), ko('이에요.')], 3000)
    expect(texts(r)).toEqual(['「빈칸은 이미 있는 말. 그렇죠」 하고 읽어요.', '머리는 This means 이에요.'])
  })

  it('한 문장이면 한 줄', () => {
    expect(texts(captionSentences([ko('한 문장뿐이에요.')], 1000))).toEqual(['한 문장뿐이에요.'])
  })
})
