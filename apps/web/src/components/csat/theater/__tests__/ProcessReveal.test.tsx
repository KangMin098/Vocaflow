// apps/web/src/components/csat/theater/__tests__/ProcessReveal.test.tsx
//
// INBOX 18:15 ⓑ #4 — 오답 거르는 물음(답 고른 뒤 · 두 줄) · 공개 뒤 「내가 짚은 곳 ↔ 근거 자리」 · 조건 밖 띠 · 걸음 접힘 순번.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { fitOutOf } from '@/lib/csat/method/fit-out'
import fitMap from '@/lib/csat/method/fit-out.json'
import { bundleStudyIndex, lureAsksOf, pickedSpots, scaffoldModeOf } from '@/lib/csat/method/process'

import { JudgeFirst } from '../JudgeFirst'
import { FitOutBand, LureAsks, PickVsEvidence } from '../ProcessReveal'

const noop = () => undefined

describe('오답 거르는 물음(a)', () => {
  it('원장 lure_questions 위 두 개 · 겹침 없음', () => {
    expect(lureAsksOf({ lure_questions: [{ ask: 'A?' }, { ask: 'A?' }, { ask: 'B?' }, { ask: 'C?' }] })).toEqual(['A?', 'B?'])
    expect(lureAsksOf(null)).toEqual([])
  })
  it('답을 고르기 전에는 없고 · 물음은 두 줄 · 정답 글자 없음', () => {
    const before = renderToStaticMarkup(<JudgeFirst sentences={[10]} lureAsks={['A?', 'B?']} pending={false} error={null} onSubmit={noop} onSkip={noop} />)
    expect(before).not.toContain('judge-lure-asks')
    const h = renderToStaticMarkup(<LureAsks asks={['A?', 'B?']} choiceLabel="③ 선지" />)
    expect(h.match(/judge-lure-ask-\d/g)).toHaveLength(2)
    expect(h).toContain('고른 ③ 선지')
    expect(h).not.toMatch(/정답|정답률|점/)
  })
})

describe('내가 짚은 곳 ↔ 근거 자리(b)', () => {
  it('걸음 짚기 + 근거 문장을 겹침 없이 오름차순으로', () => {
    expect(pickedSpots([[3, 1], [1], undefined], 5)).toEqual([1, 3, 5])
    expect(pickedSpots([], null)).toEqual([])
  })
  it('나란히 번호만 — 점수 · 비율 없음', () => {
    const h = renderToStaticMarkup(<PickVsEvidence mine={[1, 3]} evidence={[3, 4]} />)
    expect(h).toContain('내가 짚은 곳')
    expect(h).toContain('2번째 · 4번째')
    expect(h).toContain('4번째 · 5번째')
    expect(h).toContain('겹친 문장: 4번째')
    expect(h).not.toMatch(/%|정답률|점수|\d+개 중/)
  })
  it('문장 길이가 오면 줄 그림 — 짚은 줄 · 근거 줄 표시, 근거 줄은 기기 원문으로 열린다(정오 글자 없음)', () => {
    const h = renderToStaticMarkup(<PickVsEvidence mine={[1]} evidence={[3]} sentences={[10, 20, 30, 40]} lines={[null, 'mine text', null, 'Evidence line here.']} />)
    expect(h).toContain('data-testid="process-compare-lines"')
    expect(h).toMatch(/data-testid="process-compare-row-1"[^>]*|data-mine="true"/)
    expect(h).toContain('Evidence line here.')
    // 근거 아닌 줄의 원문은 열지 않는다
    expect(h).not.toContain('mine text')
    expect(h).not.toMatch(/정답|오답|맞았|틀렸/)
    expect(renderToStaticMarkup(<PickVsEvidence mine={[1]} evidence={[3]} />)).not.toContain('process-compare-lines')
  })
})

describe('조건 밖 띠(c)', () => {
  it('지도에는 유형 · 뿌리만(정답 · 근거 · 조건 문장 없음) · 124문항', () => {
    const items = (fitMap as { items: Record<string, Record<string, unknown>> }).items
    expect(Object.keys(items)).toHaveLength(124)
    for (const v of Object.values(items)) expect(Object.keys(v).sort()).toEqual(['root', 'type'])
  })
  it('조건 밖 문항 → 띠 · 통함 문항 → 없음', () => {
    const fit = fitOutOf('2014A#23')
    expect(fit).toMatchObject({ typeId: 'R-PURPOSE', root: 'R1' })
    expect(renderToStaticMarkup(<FitOutBand fit={fit} />)).toContain('기준의 조건 밖')
    expect(fitOutOf('2014A#24')).toBeNull()
    expect(renderToStaticMarkup(<FitOutBand fit={null} />)).toBe('')
  })
})

describe('걸음 접힘 규칙(d)', () => {
  it('첫 묶음 공부 2문항 full → 같은 유형 다음 묶음부터 folded → 전이 none', () => {
    expect([0, 1].map((i) => scaffoldModeOf({ role: 'study', studyIndex: bundleStudyIndex(0, i) }))).toEqual(['full', 'full'])
    expect([0, 1].map((i) => scaffoldModeOf({ role: 'study', studyIndex: bundleStudyIndex(1, i) }))).toEqual(['folded', 'folded'])
    expect(scaffoldModeOf({ role: 'transfer', studyIndex: 0 })).toBe('none')
  })
})
