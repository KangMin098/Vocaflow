// apps/web/src/app/(main)/practice/__tests__/practice-reassessment-card.test.tsx
// @vitest-environment node
// R0 VG-L2-A3 — 기준선 대비 카드: 2편 미만 · 읽기 실패 · 손님이면 그리지 않음 · 2편 이상이면 두 결과 · 조건 · 불확실성 문구.
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { buildPracticeReassessment, type ReassessmentAttempt } from '@/lib/learner/practice-reassessment'
import { PracticeReassessmentCard, PracticeReassessmentView } from '../PracticeReassessmentCard'

const a = (articleId: string, itemId: string, isCorrect: boolean, m: number): ReassessmentAttempt => ({
  id: `00000000-0000-4000-8000-${String(m).padStart(12, '0')}`,
  articleId,
  itemId,
  isCorrect,
  respondedAt: `2026-11-12T02:${String(m).padStart(2, '0')}:00Z`,
})

describe('PracticeReassessmentCard', () => {
  it('서로 다른 글 2편 미만 · 읽기 실패 · 손님이면 아무것도 그리지 않는다', () => {
    const reads = [{ state: 'ok', viewerId: 'u', comparison: null }, { state: 'unavailable' }, { state: 'signed_out' }] as const
    for (const read of reads) expect(renderToString(createElement(PracticeReassessmentCard, { read }))).toBe('')
  })

  it('2편 이상: 기준선 · 처음 보는 글의 결과와 조건, 근거 부족 문구', () => {
    const cmp = buildPracticeReassessment(
      [a('A', 'a1', true, 1), a('A', 'a2', false, 2), a('B', 'b1', true, 3)],
      new Map([['A', 'Old Tale'], ['B', 'New Story']]),
    )!
    const html = renderToString(createElement(PracticeReassessmentView, { comparison: cmp }))
    expect(html).toContain('data-testid="practice-reassessment"')
    expect(html).toContain('data-uncertainty="insufficient"')
    expect(html).toMatch(/data-testid="practice-reassessment-baseline"[^>]*data-article-id="A"/)
    expect(html).toMatch(/data-testid="practice-reassessment-latest"[^>]*data-article-id="B"/)
    expect(html).toContain('Old Tale')
    expect(html).toContain('New Story')
    expect(html).toContain('처음 푼 문항 <!-- -->2<!-- -->개 중 <!-- -->1<!-- -->개 맞힘')
    expect(html).toContain('근거 부족 — 문항 1개')
    expect(html).toContain('힌트 · 정답 보기 사용은 기록되지 않아')
    expect(html).not.toMatch(/향상|올랐|%/)
    expect(html).toContain('break-keep')
  })

  it('문항이 충분해도 한 번의 비교라고만 말한다', () => {
    const rows = [...[1, 2, 3, 4, 5].map((k) => a('A', `a${k}`, true, k)), ...[6, 7, 8, 9, 10].map((k) => a('B', `b${k}`, false, k))]
    const html = renderToString(createElement(PracticeReassessmentView, { comparison: buildPracticeReassessment(rows)! }))
    expect(html).toContain('data-uncertainty="single_comparison"')
    expect(html).toContain('단정할 수 없어요')
    expect(html).toContain('제목을 확인할 수 없는 글')
  })
})
