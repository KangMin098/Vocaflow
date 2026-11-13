// apps/web/src/components/flashcard/__tests__/completion-next-reviews.test.tsx
// @vitest-environment node
// 완료 화면 「다음 복습」 — 이번 평가로 FSRS 가 계산한 시점 묶음과 단어를 보여 준다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: () => {} }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))

import { CompletionState } from '@/components/flashcard/CompletionState'

const stats = {
  totalCards: 2,
  studiedCards: 2,
  startTime: new Date('2026-10-28T00:00:00Z'),
  durationSeconds: 120,
  ratingCounts: { again: 1, hard: 0, good: 1, easy: 0 },
  difficultWords: [],
  honestyScore: 0,
}

describe('CompletionState next reviews', () => {
  it('shows when each rated word comes back', () => {
    const html = renderToStaticMarkup(
      <CompletionState
        stats={stats}
        backHref="/flashcard"
        onRestart={() => {}}
        nextReviews={{
          total: 2,
          strengthened: 1,
          buckets: [
            { id: 'today', label: '오늘 다시', words: ['rigid'] },
            { id: 'week', label: '2~7일 안', words: ['vivid'] },
          ],
        }}
      />,
    )
    expect(html).toContain('data-testid="flashcard-next-reviews"')
    expect(html).toContain('rigid')
    expect(html).toContain('2~7일 안')
  })

  it('renders nothing without computed reviews', () => {
    const html = renderToStaticMarkup(<CompletionState stats={stats} backHref="/flashcard" onRestart={() => {}} />)
    expect(html).not.toContain('flashcard-next-reviews')
  })
})
