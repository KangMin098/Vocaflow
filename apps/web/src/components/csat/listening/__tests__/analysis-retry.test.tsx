// apps/web/src/components/csat/listening/__tests__/analysis-retry.test.tsx
// Visibility/disclosure regression; actual event/race cases use the task-owned mounted verifier.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { redactForClient, traceFixtureByKey } from '@/lib/csat/listening/fixtures'

import { ListeningTracer } from '../ListeningTracer'
import { initialItemState, judge, submit, type AnalysisState } from '../tracer-state'

const full = traceFixtureByKey('2023-L10')!
const fixture = redactForClient(full)
const judgments = full.candidates.reduce((s, c, i) => judge(s, c.id, {
  verdict: i === full.candidates.length - 1 ? 'remaining' : 'eliminated',
  utteranceId: full.utterances[0].id,
}), initialItemState())
const submitted = { ...submit(fixture, judgments), level: 'L3' as const }
const loader = vi.fn(async () => ({ status: 'held' }))
function render(state: AnalysisState, supplied = true, isSubmitted = true) {
  return renderToStaticMarkup(<ListeningTracer fixtures={[fixture]} initialAnalysis={{ [fixture.key]: state }}
    initialSnapshot={{ selectedKey: fixture.key, byItem: { [fixture.key]: isSubmitted ? submitted : judgments } }}
    loadAnalysis={supplied ? loader : undefined} />)
}

describe('ListeningTracer analysis retry visibility and closed disclosure', () => {
  it('exposes the named native focusable 44px retry only after submitted failure with loader', () => {
    const html = render({ status: 'failure' })
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>분석 다시 불러오기<\/button>/)
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:outline')
    expect(html).toContain('제출했다 — 판단은 잠겼다')
    expect(html).toContain('role="status" aria-live="polite"')
    expect(loader).not.toHaveBeenCalled()
  })
  it.each(['idle', 'loading', 'held'] as const)('does not expose retry for %s', status => {
    expect(render({ status })).not.toContain('분석 다시 불러오기')
  })
  it('does not expose retry for open analysis', () => {
    expect(render({ status: 'open', fixture: full })).not.toContain('분석 다시 불러오기')
  })
  it('does not expose an action when loader is missing or judgments unsubmitted', () => {
    expect(render({ status: 'failure' }, false)).not.toContain('분석 다시 불러오기')
    expect(render({ status: 'failure' }, true, false)).not.toContain('분석 다시 불러오기')
  })
  it.each(['failure', 'held', 'loading'] as const)('%s stays closed without answer/rationale/evidence', status => {
    const html = render({ status })
    expect(html).not.toContain('data-testid="compare"')
    expect(html).not.toContain('data-testid="official-answer"')
    expect(html).not.toContain('data-evidence=')
    expect(html).toContain('L3 근거 강조는 판단을 제출하고 정답 공개가 열린 뒤에 보인다')
  })
})
