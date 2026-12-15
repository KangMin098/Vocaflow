// apps/web/src/lib/flashcard/__tests__/completion-headline.test.ts
import { describe, expect, it } from 'vitest'

import { completionHeadline } from '@/lib/flashcard/completion-headline'

describe('completionHeadline', () => {
  it('celebrates a clean run', () => {
    expect(completionHeadline({ again: 0, hard: 0, good: 3, easy: 2 })).toBe('모두 기억해 냈어요')
  })
  it('acknowledges a hard session', () => {
    expect(completionHeadline({ again: 2, hard: 1, good: 2, easy: 0 })).toBe('어려운 단어와 끝까지 씨름했어요')
  })
  it('keeps the neutral line otherwise and when nothing was rated', () => {
    expect(completionHeadline({ again: 1, hard: 0, good: 3, easy: 0 })).toBe('오늘의 학습이 완료됐어요')
    expect(completionHeadline({ again: 0, hard: 0, good: 0, easy: 0 })).toBe('오늘의 학습이 완료됐어요')
  })
})
