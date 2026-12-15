// apps/web/src/components/flashcard/__tests__/completion-streak.test.tsx
// @vitest-environment node
// 완료 화면 연속 학습 배지 — 아는 수만 말하고, 저장을 확인 못 한 세션에는 말하지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: () => {} }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))

import { CompletionState, type FlashcardSaveState } from '@/components/flashcard/CompletionState'

const stats = {
  totalCards: 2,
  studiedCards: 2,
  startTime: new Date('2026-10-28T00:00:00Z'),
  durationSeconds: 120,
  ratingCounts: { again: 1, hard: 0, good: 1, easy: 0 },
  difficultWords: [],
  honestyScore: 0,
}
const render = (streakAfter: number | null | undefined, saveState?: FlashcardSaveState) =>
  renderToStaticMarkup(
    <CompletionState stats={stats} backHref="/flashcard" onRestart={() => {}} streakAfter={streakAfter} saveState={saveState} />,
  )

describe('CompletionState streak badge', () => {
  it('shows the server-computed streak', () => {
    const html = render(4, { phase: 'acknowledged', total: 2, acked: 2 })
    expect(html).toContain('data-completion-streak')
    expect(html).toContain('>4<')
    expect(html).toContain('일째 이어 가는 중')
  })
  it('stays silent when the streak is unknown or zero', () => {
    expect(render(null)).not.toContain('data-completion-streak')
    expect(render(undefined)).not.toContain('data-completion-streak')
    expect(render(0)).not.toContain('data-completion-streak')
  })
  it('stays silent when the save was not confirmed', () => {
    expect(render(3, { phase: 'unconfirmed', total: 2, acked: 0, remaining: 2, skipped: 0, retrying: false, captureIncomplete: false })).not.toContain('data-completion-streak')
    expect(render(3, { phase: 'identity-unavailable', total: 2, acked: 0 })).not.toContain('data-completion-streak')
  })
})
