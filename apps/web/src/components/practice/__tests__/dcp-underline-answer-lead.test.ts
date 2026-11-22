// apps/web/src/components/practice/__tests__/dcp-underline-answer-lead.test.ts
// 어법 · 어휘 밑줄 고르기의 정답 줄 — 영어 낱말 뒤에 조사를 붙이지 않는다(「remaining 가 어법에 맞아요」 회귀)
import { describe, expect, it } from 'vitest'

import { underlineAnswerLead } from '../DcpPlayer'

describe('밑줄 고르기 정답 줄', () => {
  it('어법은 「어법에 맞는 꼴은」 · 어휘는 「이 자리에 올 낱말은」 — 조사 없이 낱말이 뒤에 온다', () => {
    expect(underlineAnswerLead('grammar_choice')).toBe('어법에 맞는 꼴은')
    expect(underlineAnswerLead('vocab_choice')).toBe('이 자리에 올 낱말은')
    expect(underlineAnswerLead('grammar_choice')).not.toMatch(/[가이]$/)
  })
})
