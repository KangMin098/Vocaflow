// apps/web/src/app/(main)/flashcard/__tests__/blank-out.test.ts
import { describe, expect, it } from 'vitest'

import { blankOut } from '../FlashcardHubClient'

describe('blankOut — 첫 카드 예문의 표제어 자리 비우기', () => {
  it('표제어와 흔한 굴절형을 칸으로', () => {
    expect(blankOut('She hopes it works. I hope so.', 'hope')).toBe('She _____ it works. I _____ so.')
    expect(blankOut('They danced all night.', 'dance')).toBe('They _____ all night.')
    expect(blankOut('He was following me.', 'follow')).toBe('He was _____ me.')
  })
  it('부분 일치는 건드리지 않는다', () => {
    expect(blankOut('The helpful man helped.', 'help')).toBe('The helpful man _____.')
  })
  it('정규식 메타문자가 든 표제어도 안전', () => {
    expect(blankOut('Use a (c) mark.', '(c)')).toBe('Use a (c) mark.')
  })
})
