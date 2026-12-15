// apps/web/src/lib/spellforge/__tests__/completion-headline.test.ts
import { describe, expect, it } from 'vitest'

import { spellCompletionHeadline } from '@/lib/spellforge/completion-headline'

describe('spellCompletionHeadline', () => {
  it('celebrates a perfect run', () => expect(spellCompletionHeadline(5, 5)).toBe('모든 철자를 손이 기억했어요'))
  it('acknowledges a hard run', () => expect(spellCompletionHeadline(1, 5)).toBe('어려운 철자와 끝까지 씨름했어요'))
  it('stays neutral otherwise or with no words', () => {
    expect(spellCompletionHeadline(3, 5)).toBe('오늘의 학습이 완료됐어요')
    expect(spellCompletionHeadline(0, 0)).toBe('오늘의 학습이 완료됐어요')
  })
})
