// apps/web/src/components/csat/diagnosis/map/__tests__/ungraded-review.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { CORE_AXES } from '@/lib/csat/map/core'
import { stepByKey, type StepView } from '@/lib/csat/map/learner-path'
import type { MapPageData } from '@/lib/csat/map/load'
import { summarizePractice, type AttemptRow, type PracticeResult } from '@/lib/csat/map/practice-results'
import { withMapReturn } from '@/lib/csat/map-return'

import { StepSheet } from '../StepSheet'
import type { useTaskDone } from '../useTaskDone'

const TASK = 'B6-3'
const CONFIRM = '/csat/item/2022-20#principle'
const NEXT = '/csat/practice/claim-support?different=1'
const NOW = new Date('2026-10-20T00:00:00Z')
const reviewAt = '2026-10-15T00:00:00Z'
const row = (is_correct: boolean | null, answered_at: string): AttemptRow => ({ task_key: 'claim-support', item_ref: '2022#20', is_correct, answered_at })
const step: StepView = {
  ...stepByKey('structure'), evidence: 'observed',
  axisView: { ...CORE_AXES.find((a) => a.code === 'R')!, status: 'insufficient', contributions: 0, basis: 'rule_proxy', observed: null, minLineN: null, rankingEstimate: null },
}

function render(result: PracticeResult, done = false) {
  const toggle = vi.fn()
  const tasks = { done: new Set(done ? [TASK] : []), err: null, toggle } as unknown as ReturnType<typeof useTaskDone>
  const confirm = { target: '2022#20', taskKey: 'claim-support', href: CONFIRM, label: '같은 과제 확인' }
  const data = {
    model: { reference: { exams: [] }, lineRefItems: {}, goalSet: false }, nodes: [],
    tasks: [{ id: TASK, line_code: 'B6', title: '핵심 확인', how: '근거를 확인해요.', done_when: '확인 뒤 직접 표시', cadence: '필요할 때' }],
    practiceLinks: { [TASK]: { ...confirm, itemId: confirm.target, confirm: [confirm] } },
    practiceResults: { [TASK]: result }, practiceNext: { [TASK]: NEXT },
  } as unknown as MapPageData
  const html = renderToStaticMarkup(<StepSheet data={data} step={step} tasks={tasks} onClose={() => undefined} embedded />)
  return { html, toggle, tasks }
}

function ungraded(at: string | null = reviewAt, transfer = false) {
  return summarizePractice([row(true, '2026-10-08T10:00:00Z'), row(null, '2026-10-16T10:00:00Z')], null, {
    now: NOW, reviews: at ? [{ item_ref: '2022#20', review_at: at, deleted_at: null }] : [],
    transfers: transfer ? [{ ...row(false, '2026-10-17T10:00:00Z'), item_ref: '2023#22' }] : [],
  })
}

describe('StepSheet 미판정 결과와 같은 과제 재확인', () => {
  it.each([reviewAt, '2026-10-25T00:00:00Z'])('예약 %s를 보이며 오답 · 완료로 안내하지 않는다', (at) => {
    const { html, toggle } = render(ungraded(at))
    expect(html).toContain('data-next="ungraded"')
    expect(html).toContain('이번 판단을 확인할 수 없어요')
    expect(html).toContain('위에 있는 같은 과제의 확인 링크')
    expect(html).toContain('data-testid="find-practice-review"')
    expect(html).toContain(at === reviewAt ? '10월 15일' : '10월 25일')
    expect(html).toContain('처음 맞았어요')
    expect(html).toContain('최근(10월 16일) 판정 없음')
    expect(html).not.toContain('다음: 결과 안내에서 짚어 준 문장')
    expect(html).not.toContain('이 확인은 마쳤어요')
    expect(html).not.toContain('data-testid="find-next-practice"')
    expect(html).not.toContain('data-testid="find-next-reassess"')
    expect(toggle).not.toHaveBeenCalled()
  })

  it('새 URL 대신 이미 있는 같은 과제 확인 링크를 그대로 둔다', () => {
    const { html } = render(ungraded())
    const expected = withMapReturn(CONFIRM, { task: TASK, step: 'structure' }).replaceAll('&', '&amp;')
    expect(html).toContain(`href="${expected}"`)
    expect(html.match(/data-testid="find-practice-link"/g)).toHaveLength(1)
    expect(html).not.toContain(`href="${NEXT.replaceAll('&', '&amp;')}"`)
  })

  it('예약이 없는 미판정은 날짜를 만들지 않는다', () => {
    const { html } = render(ungraded(null))
    expect(html).toContain('data-next="ungraded"')
    expect(html).not.toContain('data-testid="find-practice-review"')
  })

  it('전이 원본 결과는 보존하지만 미판정에서 전이 · 재진단 CTA를 추가하지 않는다', () => {
    const { html } = render(ungraded(reviewAt, true))
    expect(html).toContain('data-testid="find-practice-transfer"')
    expect(html).toContain('다른 지문에 적용 1번 · 최근 다시 볼 곳이 있었어요')
    expect(html).not.toContain('data-testid="find-next-practice"')
    expect(html).not.toContain('data-testid="find-next-reassess"')
  })

  it.each([false, true])('미판정 표시만으로 수동 체크 상태 %s를 바꾸지 않는다', (done) => {
    const { html, toggle, tasks } = render(ungraded(), done)
    const checkbox = html.match(/<input[^>]*type="checkbox"[^>]*>/)?.[0]
    expect(checkbox).toBeDefined()
    expect(checkbox?.includes('checked=""')).toBe(done)
    expect(tasks.done.has(TASK)).toBe(done)
    expect(toggle).not.toHaveBeenCalled()
  })

  it('기존 오답 안내 · 정답 뒤 복습 · 넘어가기 링크는 유지한다', () => {
    const wrong = summarizePractice([row(false, '2026-10-08T10:00:00Z')], null)
    expect(render(wrong).html).toContain('다음: 결과 안내에서 짚어 준 문장')
    const due = summarizePractice([row(true, '2026-10-08T10:00:00Z')], null, { now: NOW, reviews: [{ item_ref: '2022#20', review_at: reviewAt, deleted_at: null }] })
    expect(render(due).html).toContain('다시 보기로 잡아 둔 때(10월 15일)가 됐어요')
    const passed = summarizePractice([row(true, '2026-10-08T10:00:00Z')], null)
    expect(render(passed).html).toContain('data-testid="find-next-practice"')
    const transferred = { ...passed, transfer: { attempts: 1, latestCorrect: true } }
    expect(render(transferred).html).toContain('data-testid="find-next-reassess"')
  })
})
