// apps/web/src/components/csat/diagnosis/map/__tests__/practice-results-unavailable.test.tsx
// J05 — StepSheet 는 수행 요약 읽기 실패(practiceResults undefined)를 「수행 0건」과 다르게 말한다.
//   확인 링크가 있는 과제에만 「수행 요약을 지금 읽지 못했어요」 한 줄 · 결과 줄 · 다음 행동(마쳤어요 · 전이 · 재진단) 없음.
//   요약을 읽었고 수행이 0건이면(practiceResults {}) 예전처럼 아무 줄도 없다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { CORE_AXES } from '@/lib/csat/map/core'
import { stepByKey, type StepView } from '@/lib/csat/map/learner-path'
import type { MapPageData } from '@/lib/csat/map/load'

import { StepSheet } from '../StepSheet'
import type { useTaskDone } from '../useTaskDone'

const TASK = 'B6-3'
const OTHER = 'B6-4'
const step: StepView = {
  ...stepByKey('structure'), evidence: 'observed',
  axisView: { ...CORE_AXES.find((a) => a.code === 'R')!, status: 'insufficient', contributions: 0, basis: 'rule_proxy', observed: null, minLineN: null, rankingEstimate: null },
}

function render(practiceResults: MapPageData['practiceResults']) {
  const tasks = { done: new Set<string>(), err: null, toggle: vi.fn() } as unknown as ReturnType<typeof useTaskDone>
  const confirm = { target: '2022#20', taskKey: 'claim-support', href: '/csat/item/2022-20#principle', label: '같은 과제 확인' }
  const data = {
    model: { reference: { exams: [] }, lineRefItems: {}, goalSet: false }, nodes: [],
    tasks: [
      { id: TASK, line_code: 'B6', title: '핵심 확인', how: '근거를 확인해요.', done_when: '확인 뒤 직접 표시', cadence: '필요할 때' },
      { id: OTHER, line_code: 'B6', title: '연결 없는 과제', how: '읽어요.', done_when: '읽은 뒤', cadence: '필요할 때' },
    ],
    practiceLinks: { [TASK]: { ...confirm, itemId: confirm.target, confirm: [confirm] } },
    practiceResults,
  } as unknown as MapPageData
  return renderToStaticMarkup(<StepSheet data={data} step={step} tasks={tasks} onClose={() => undefined} embedded />)
}

describe('StepSheet 수행 요약 읽기 실패', () => {
  it('practiceResults undefined → 연결된 과제에만 「읽지 못했어요」 · 다음 행동 · 결과 줄 없음', () => {
    const html = render(undefined)
    expect(html.match(/data-testid="find-practice-unavailable"/g)).toHaveLength(1)
    expect(html).toContain(`data-task="${TASK}"`)
    expect(html).toContain('수행 요약을 지금 읽지 못했어요')
    expect(html).toContain('확인을 안 했다는 뜻은 아니에요')
    expect(html).not.toContain('이 확인은 마쳤어요')
    expect(html).not.toContain('data-testid="find-next-practice"')
    expect(html).not.toContain('data-testid="find-next-reassess"')
    expect(html).not.toContain('이번 확인의 결과일 뿐')
    // 확인 링크 자체는 그대로 — 읽기 실패가 확인 경로를 막지 않는다
    expect(html).toContain('data-testid="find-practice-link"')
  })

  it('요약을 읽었고 수행 0건({}) → 예전 그대로 아무 줄도 없다', () => {
    const html = render({})
    expect(html).not.toContain('find-practice-unavailable')
    expect(html).not.toContain('이번 확인의 결과일 뿐')
  })
})
