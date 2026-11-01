// apps/web/src/components/textfit/__tests__/fit-print-passage-choice.test.tsx
//
// `/fit` 인쇄 범위 = 교사가 고른 것(T-0337). 기본은 낱말 장뿐, 지문 판면은 「지문도 함께 인쇄」 를
// 고른 **그 결과·그 원문**일 때만. 공유 결과(원문 없음)는 고를 수 없다.
// 실제 PublicFitClient 경로의 전환·A→B→A·인쇄 DOM 은 node 환경에서 클릭할 수 없어 PC 하네스
// (output/claude-team/fit-print-passage-choice)가 본다.

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { LevelProfile } from '@/lib/textfit/profile'

import { canPrintPassage } from '../PublicFitClient'
import { WorksheetControls } from '../WorksheetControls'

const P = { uniqueContentWords: 3 } as unknown as LevelProfile
const OK = { profile: P, profileSource: 'abc', analysed: 'abc', loading: false, error: null, viewingShared: false, hasTokens: true }

describe('canPrintPassage', () => {
  it('지금 결과가 지금 원문을 분석한 것일 때만 고를 수 있다', () => {
    expect(canPrintPassage(OK)).toBe(true)
  })
  it.each([
    ['결과 없음', { profile: null }],
    ['공유 결과 — 원문 없음', { profileSource: null, viewingShared: true }],
    ['원문이 공유 결과면 출처가 있어도 막는다', { viewingShared: true }],
    ['새 입력의 첫 화면(결과는 옛 원문)', { analysed: 'abcd' }],
    ['분석 중', { loading: true }],
    ['오류', { error: '지금은 분석이 어려워요.' }],
    ['칠할 조각 없음', { hasTokens: false }],
  ])('%s → 고를 수 없다', (_, patch) => {
    expect(canPrintPassage({ ...OK, ...patch })).toBe(false)
  })
})

const controls = (passage?: { available: boolean; checked: boolean; unavailable?: 'no-source' | 'not-ready' }) =>
  renderToStaticMarkup(
    <WorksheetControls
      mode="both"
      onModeChange={() => {}}
      wordCount={4}
      passage={passage && { ...passage, onChange: () => {} }}
    />,
  )

describe('WorksheetControls 지문 선택', () => {
  it('기본(고르지 않음): 체크 해제 · 「지문은 인쇄되지 않아요」', () => {
    const html = controls({ available: true, checked: false })
    expect(html).toMatch(/<input type="checkbox"(?![^>]*checked="")(?![^>]*disabled="")[^>]*>/)
    expect(html).toContain('지문 판면도 첫 장에 함께 인쇄')
    expect(html).toContain('지문은 인쇄되지 않아요.')
    expect(html).toContain('낱말 4개 · A4')
    expect(html).not.toContain('지문 1장')
  })
  it('고름: 체크 · 장 수와 문구가 지문 1장을 말한다', () => {
    const html = controls({ available: true, checked: true })
    expect(html).toMatch(/<input type="checkbox"[^>]*checked=""/)
    expect(html).toContain('지문 1장 + 낱말 4개 · A4')
    expect(html).toContain('위 판면(지문)이 첫 장으로 인쇄돼요.')
    expect(html).not.toContain('지문은 인쇄되지 않아요.')
  })
  it('원문 없는 결과: 체크 상자는 꺼져 있고 고른 값이 남아 있어도 체크되지 않는다', () => {
    const html = controls({ available: false, checked: true, unavailable: 'no-source' })
    expect(html).toMatch(/<input type="checkbox"[^>]*disabled=""/)
    expect(html).not.toMatch(/<input type="checkbox"[^>]*checked=""/)
    expect(html).toContain('원문이 없는 결과라 지문은 인쇄되지 않아요.')
    expect(html).not.toContain('지문 1장')
  })
  it('분석 중·오류(원문은 있으나 결과 미확정): 「원문이 없다」 고 말하지 않는다', () => {
    const html = controls({ available: false, checked: false, unavailable: 'not-ready' })
    expect(html).toMatch(/<input type="checkbox"[^>]*disabled=""/)
    expect(html).toContain('결과가 확정되면 고를 수 있어요')
    expect(html).not.toContain('원문이 없는 결과')
  })
  it('선택을 넘기지 않는 호출자는 예전처럼 체크 상자 없이 「지문은 인쇄되지 않아요」', () => {
    const html = controls()
    expect(html).not.toContain('type="checkbox"')
    expect(html).toContain('지문은 인쇄되지 않아요.')
  })
})
