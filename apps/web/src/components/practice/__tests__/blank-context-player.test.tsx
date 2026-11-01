// apps/web/src/components/practice/__tests__/blank-context-player.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { DcpGradeOk, DcpItem } from '@/lib/learner/dcp'
import { StoryAuthSourceContext, type StoryAuthSource, type StoryAuthStatus } from '@/components/library/story/use-story-auth-guard'

const actions = vi.hoisted(() => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn(), submitArticlePractice: vi.fn() }))
vi.mock('@/lib/learner/dcp-actions', () => actions)
vi.mock('@/lib/learner/article-practice-actions', () => ({ submitArticlePractice: actions.submitArticlePractice }))

import { ArticlePracticeBridge, makeArticleGrade } from '../ArticlePracticeBridge'
import { DcpPlayer, DcpRevisitView, type SeenFeedback } from '../DcpPlayer'

const item: DcpItem = { id: 'blank-a', type: 'blank', paragraphIdx: 0, payload: { passage: 'Families can ____ food. They share a meal.', stemKo: '빈칸에 맞는 표현은?', choices: ['skip', 'wait', 'serve', 'paint', 'call'], underline: null, summarySentence: null } }
const right: DcpGradeOk = { ok: true, correct: true, attemptId: 'receipt-a', answerKey: null }
const wrong: DcpGradeOk = { ok: true, correct: false, attemptId: 'receipt-b', answerKey: { answer: 3, explanation_ko: 'Controlled post-grade explanation.' } }
const source = (id: string | null): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => id, testOnlyKnownUserId: () => id })
const ctx = { articleId: '267ef969-2a3a-4dc9-b6b7-a85246df543f', textId: 'text-a', ownerId: 'actor-a' }
const entry = (result = wrong, selected = 1): SeenFeedback => ({ item, result, submitted: { choice: selected } })
const review = (e: SeenFeedback, opt?: boolean, items = [item]) => renderToStaticMarkup(<DcpRevisitView entry={e} items={items} onBack={() => undefined} blankContextCompare={opt} />)

beforeEach(() => { vi.clearAllMocks() })

describe('actual Player/Feedback/Revisit composition — article-only opt-in', () => {
  it('다른 호출자의 기본false는 기존 재방문 피드백과 같고 비교를 만들지 않는다', () => {
    expect(review(entry())).toBe(review(entry(), false))
    expect(review(entry())).not.toContain('blank-context-compare')
    expect(review(entry())).toContain('Controlled post-grade explanation.')
  })
  it('유효한 오답 · 정답 nullkey의 재방문에만 접힌 비교를 명시적으로 켠다', () => {
    for (const e of [entry(), entry(right, 3)]) {
      const html = review(e, true)
      expect(html).toContain('data-testid="blank-context-toggle"')
      expect(html).toContain('aria-expanded="false"')
      expect(html).not.toContain('data-testid="blank-context-panel"')
      expect(html).toContain('요약으로')
    }
  })
  it('잘못되거나 같은 오답 키는 기존 피드백 그대로 남긴다', () => {
    for (const answer of [undefined, '3', 0, 6, 1]) {
      const e = entry({ ...wrong, answerKey: { answer, explanation_ko: 'Controlled post-grade explanation.' } })
      expect(review(e, true)).toBe(review(e, false))
    }
  })
  it('현재 items에 없는 옛 객체는 새 비교를 켤 수 없다 — same-id 새 payload도 같다', () => {
    expect(review(entry(), true, [{ ...item, payload: { ...item.payload } }])).not.toContain('blank-context-compare')
    expect(review(entry(), true, [])).not.toContain('blank-context-compare')
  })
  it('제출 전 실제 Player는 opt-in 여부와 무관하게 비교/새 정답을 그리지 않는다', () => {
    for (const opt of [false, true]) {
      const html = renderToStaticMarkup(<DcpPlayer items={[item]} blankContextCompare={opt} />)
      expect(html).toContain('Families can ____ food.')
      expect(html).not.toContain('blank-context-compare')
      expect(html).not.toContain('등록된 정답 표현')
      expect(html).not.toContain('Controlled post-grade explanation.')
    }
  })
  it('제목 · 내용 일치는 opt-in되어도 기존 피드백에 빈칸 비교가 붙지 않는다', () => {
    for (const type of ['title', 'content_match'] as const) {
      const other = { ...item, type }
      const e = { ...entry(), item: other }
      expect(review(e, true, [other])).not.toContain('blank-context-compare')
    }
  })
  it('기사 Bridge의 같은 계정 시작은 정상 선택지이며 계정 변경은 원문도 비교도 숨긴다', () => {
    for (const id of ['actor-a', 'actor-b', null]) {
      const html = renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(id)}><ArticlePracticeBridge {...ctx} items={[item]} vocab={{ kind: 'text' }} /></StoryAuthSourceContext.Provider>)
      expect(html).not.toContain('blank-context-compare')
      expect(html.includes('Families can ____ food.')).toBe(id === 'actor-a')
    }
  })
  it('기존 actor guard는 오래된 제출 콜백과 늦은 성공을 그대로 막는다', async () => {
    const submit = vi.fn(async () => right)
    let status: StoryAuthStatus = 'same'
    const grade = makeArticleGrade(ctx, { getStatus: () => status }, submit)
    status = 'changed'
    expect((await grade(item.id, { choice: 3 })).ok).toBe(false)
    expect(submit).not.toHaveBeenCalled()
    status = 'same'
    submit.mockImplementationOnce(async () => { status = 'checking'; return right })
    expect((await grade(item.id, { choice: 3 })).ok).toBe(false)
    expect(submit).toHaveBeenCalledTimes(1)
  })
  it('렌더/재방문 자체는 grade · 기록 · 서버 제출을 부르지 않는다', () => {
    review(entry(), true)
    renderToStaticMarkup(<DcpPlayer items={[item]} blankContextCompare />)
    expect(actions.gradeDcpItem).not.toHaveBeenCalled()
    expect(actions.recordDcpErrorCause).not.toHaveBeenCalled()
    expect(actions.submitArticlePractice).not.toHaveBeenCalled()
  })
})
