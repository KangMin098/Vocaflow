// apps/web/src/components/flashcard/__tests__/completion-self-rating-label.test.tsx
// @vitest-environment node
// T-0260 — Flashcard 완료의 숫자는 「이번에 몰라요·어려워요로 평가한 카드」다. 확정되지 않은 복습 일정(내일 오전)을 약속하지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const recorded = vi.hoisted(() => ({ calls: [] as unknown[] }))
vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: (p: unknown) => { recorded.calls.push(p) } }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))

import { CompletionState } from '@/components/flashcard/CompletionState'

const statsOf = (again: number, hard: number) => ({
  totalCards: 4,
  studiedCards: 4,
  startTime: new Date('2026-10-28T00:00:00Z'),
  durationSeconds: 120,
  ratingCounts: { again, hard, good: 4 - again - hard, easy: 0 },
  difficultWords: [],
  honestyScore: 0,
})
const html = (again: number, hard: number) => renderToStaticMarkup(<CompletionState stats={statsOf(again, hard)} backHref="/workspace" onRestart={() => {}} />).replace(/<!-- -->/g, '')

describe('CompletionState 자기평가 문구', () => {
  it('완료 활동과 저장 확인을 구분하고, 확인 중에는 복습 일정 반영을 약속하지 않는다', () => {
    const props = { stats: statsOf(1, 0), backHref: '/workspace?from=cards', onRestart: () => {}, saveState: { phase: 'checking' as const, total: 4, acked: 0 } }
    const h = renderToStaticMarkup(<CompletionState {...props} />)
    expect(h).toContain('오늘의 학습이 완료됐어요')
    expect(h).toContain('평가 4개의 저장을 확인하고 있어요.')
    expect(h).toContain('role="status"')
    expect(h).not.toContain('다음 복습 시점은 평가에 따라 정해져요.')
    expect(h).toContain('href="/workspace?from=cards"')
  })
  it('명시적 전체 ACK가 있을 때만 저장 완료를 말한다', () => {
    const props = { stats: statsOf(1, 0), backHref: '/workspace', onRestart: () => {}, saveState: { phase: 'acknowledged' as const, total: 4, acked: 4 } }
    const h = renderToStaticMarkup(<CompletionState {...props} />)
    expect(h).toContain('평가 4개가 모두 저장됐어요.')
  })
  it('0건 — 평가한 카드가 없다고 사실대로 · 일정 약속 없음', () => {
    const h = html(0, 0)
    expect(h).toContain('이번에는 「몰라요」·「어려워요」로 평가한 카드가 없어요.')
    expect(h).toContain('몰라요·어려워요')
  })
  it('1건 · 복수 건 — 이번 자기평가 건수로', () => {
    expect(html(1, 0)).toContain('이번에 <strong class="font-display font-[700] not-italic text-[var(--p)]">1개</strong>를 「몰라요」·「어려워요」로 평가했어요.')
    expect(html(1, 2)).toContain('>3개</strong>를 「몰라요」·「어려워요」로 평가했어요.')
  })
  it('확정되지 않은 일정 문구 0 — 「내일」 · 「오전」 · 「다음 만남」 · 「내일 다시」 없음', () => {
    for (const h of [html(0, 0), html(1, 0), html(2, 1)]) for (const w of ['내일', '오전', '다음 만남']) expect(h).not.toContain(w)
  })
  it('점수 payload 는 그대로(ratingCounts · correctCount · accuracy)', () => {
    recorded.calls.length = 0
    html(1, 2)
    expect(recorded.calls[0]).toMatchObject({ module: 'flashcard', score: 1, correctCount: 1, totalQuestions: 4, accuracy: 25, metadata: { ratingCounts: { again: 1, hard: 2, good: 1, easy: 0 } } })
  })
  it('4장 중 마지막 1장만 재개해 평가하면 이번 완료 표시도 1장이다', () => {
    const stats = { ...statsOf(0, 0), ratingCounts: { again: 0, hard: 0, good: 1, easy: 0 } }
    const h = renderToStaticMarkup(<CompletionState stats={stats} backHref="/workspace" onRestart={() => {}} />).replace(/<!-- -->/g, '')
    expect(h).toContain('1개의 단어와 함께한')
    expect(h).not.toContain('4개의 단어와 함께한')
    expect(h).toMatch(/>1<\/p><p[^>]*>학습한 단어<\/p>/)
  })
  it('재개 후 1장 평가한 점수는 전체 큐 4장이 아닌 같은 1장을 분모로 한다', () => {
    recorded.calls.length = 0
    const stats = { ...statsOf(0, 0), ratingCounts: { again: 0, hard: 0, good: 1, easy: 0 } }
    renderToStaticMarkup(<CompletionState stats={stats} backHref="/workspace" onRestart={() => {}} />)
    expect(recorded.calls).toHaveLength(1)
    expect(recorded.calls[0]).toMatchObject({
      module: 'flashcard', score: 1, totalQuestions: 1, correctCount: 1, accuracy: 100,
      metadata: { ratingCounts: { again: 0, hard: 0, good: 1, easy: 0 } },
    })
  })
  it.each([
    { ratingCounts: { again: 1, hard: 2, good: 1, easy: 0 }, total: 4, score: 1, accuracy: 25 },
    { ratingCounts: { again: 1, hard: 0, good: 0, easy: 1 }, total: 2, score: 1, accuracy: 50 },
    { ratingCounts: { again: 0, hard: 0, good: 0, easy: 0 }, total: 0, score: 0, accuracy: 0 },
  ])('새 4장 · 재개 혼합 · 0건에서 표시와 기존 자기평가 payload가 같은 범위다: $total', ({ ratingCounts, total, score, accuracy }) => {
    recorded.calls.length = 0
    const stats = { ...statsOf(0, 0), ratingCounts, honestyScore: 25 }
    const h = renderToStaticMarkup(<CompletionState stats={stats} backHref="/workspace" onRestart={() => {}} />).replace(/<!-- -->/g, '')
    expect(h).toContain(`${total}개의 단어와 함께한`)
    expect(h).toMatch(new RegExp(`>${total}</p><p[^>]*>학습한 단어</p>`))
    expect(recorded.calls).toEqual([{
      module: 'flashcard', score, totalQuestions: total, correctCount: score, accuracy,
      durationSeconds: 120, content: undefined,
      metadata: { ratingCounts, honestyScore: 25, difficultCount: 0 },
    }])
  })
  it('긴 한글 문단은 keep-all 로 줄바꿈(낱말 쪼개짐 방지)', () => {
    expect(html(2, 1)).toMatch(/\[word-break:keep-all\][^>]*>이번에/)
  })
})
