// apps/web/src/components/csat/pilot/__tests__/PilotRun.test.tsx
//
// 마크업 불변식 — 점수 · 정답 · 오답 방식이 없는가, 손가락이 닿는가(44px), 보이는 focus, 한글 break-keep.
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PILOT_REASONS, chooseAnswer, emptyAnswer, toggleElim, togglePick } from '@/lib/csat/pilot/forms'
import type { PilotScreenItem } from '@/lib/csat/pilot/server'

import { PilotRun } from '../PilotRun'

const item = (id: string, branch: PilotScreenItem['branch']): PilotScreenItem => ({ id, branch, label: `${id} 문항`, sentences: [120, 80, 200, 60] })
const FORMS = {
  pre: [item('X#1', 'A'), item('X#2', 'B'), item('X#3', 'C'), item('X#4', 'D')],
  post: [item('Y#1', 'A'), item('Y#2', 'B'), item('Y#3', 'C'), item('Y#4', 'D')],
}

describe('PilotRun', () => {
  it('시작 화면 — 참가 코드에 보이는 레이블, 전/후 판 고르기', () => {
    const html = renderToString(<PilotRun forms={FORMS} />)
    expect(html).toContain('data-testid="pilot-start"')
    expect(html).toMatch(/<label[^>]*for="pilot-code"/)
    expect(html).toContain('data-testid="pilot-form-pre"')
    expect(html).toContain('data-testid="pilot-form-post"')
    expect(html).toContain('min-h-[44px]')
  })

  it('문항 화면 — 네 단계 · 문장 막대만 · 정답 표시 없음', () => {
    let a = chooseAnswer(togglePick(togglePick(emptyAnswer(), 3), 1), 2)
    a = toggleElim(a, 4)
    const html = renderToString(<PilotRun forms={FORMS} initial={{ code: 'P-01', form: 'pre', index: 0, answer: a }} />)
    expect(html).toContain('data-item="X#1"')
    expect((html.match(/data-testid="pilot-sentence"/g) ?? []).length).toBe(4)
    expect(html).toContain('1번째')
    expect(html).toContain('2번째')
    expect((html.match(/data-testid="pilot-answer"/g) ?? []).length).toBe(5)
    expect((html.match(/data-testid="pilot-reason"/g) ?? []).length).toBe(PILOT_REASONS.length)
    expect(html).not.toMatch(/정답|점수|맞혔|틀렸/)
    // 아직 다 고르지 않았으니 넘어갈 수 없다
    expect(html).toMatch(/data-testid="pilot-next"[^>]*disabled=""|disabled=""[^>]*data-testid="pilot-next"/)
    expect(html).toContain('focus-visible:outline')
    expect(html).toContain('break-keep')
  })

  it('끝 화면 — 「기록했어요」와 내려받기뿐, 점수 없음', () => {
    const done = { schema: 'csat-pilot-v1' as const, code: 'P-01', form: 'pre' as const, started_at: 'a', finished_at: 'b', items: [] }
    const html = renderToString(<PilotRun forms={FORMS} initial={{ done }} />)
    expect(html).toContain('기록했어요')
    expect(html).toContain('download="csat-pilot-P-01-pre.json"')
    expect(html).not.toMatch(/점수|정답|맞힘/)
  })
})
