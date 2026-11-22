// apps/web/src/components/csat/theater/__tests__/loop-next-bar.test.tsx
// 한 바퀴 다음 행동 붙박이(3차 ⑨⑩) — 단계 순서 · 단추 글 · 검정 하나 · 단계 띠의 마지막 화면
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { LoopNextBar, loopNextLabel, nextLoopStep } from '../LoopNextBar'
import { LOOP_STAGES, loopStage } from '../LoopRail'

const noop = () => {}

describe('nextLoopStep', () => {
  it('대조 → 기준 → 적용 → 얻은 것 → 끝', () => {
    expect(nextLoopStep('contrast', { hasCriterion: true })).toBe('criterion')
    expect(nextLoopStep('criterion', { hasCriterion: true })).toBe('apply')
    expect(nextLoopStep('apply', { hasCriterion: true })).toBe('summary')
    expect(nextLoopStep('summary', { hasCriterion: true })).toBeNull()
  })
  it('기준이 없는 문항은 기준 단계를 건너뛴다', () => {
    expect(nextLoopStep('contrast', { hasCriterion: false })).toBe('apply')
  })
})

describe('LoopNextBar', () => {
  it('대조 뒤 첫 단추는 「다음: 이 문항의 기준 한 줄 →」', () => {
    const html = renderToStaticMarkup(<LoopNextBar step="contrast" hasCriterion criterionKept={false} onNext={noop} />)
    expect(html).toContain(loopNextLabel('criterion'))
    expect(html).toContain('data-next="criterion"')
  })
  it('기준을 담기 전에는 보조 단추(담지 않고 다음) · 담은 뒤에는 적용으로', () => {
    expect(renderToStaticMarkup(<LoopNextBar step="criterion" hasCriterion criterionKept={false} onNext={noop} />)).toContain('담지 않고 다음으로')
    expect(renderToStaticMarkup(<LoopNextBar step="criterion" hasCriterion criterionKept onNext={noop} />)).toContain('다음: 같은 설계의 문항에 적용')
  })
  it('마지막 화면(얻은 것)에서는 단추가 없다', () => {
    expect(renderToStaticMarkup(<LoopNextBar step="summary" hasCriterion criterionKept onNext={noop} />)).toBe('')
  })
})

describe('loopStage · 단계 띠', () => {
  const base = { phase: 'practice' as const, judging: false, probing: false, contrastOn: true, criterionKept: false }
  it('화면 단계를 그대로 따른다 · 얻은 것은 띠의 마지막', () => {
    expect(loopStage({ ...base, step: 'contrast' })).toBe('contrast')
    expect(loopStage({ ...base, step: 'criterion' })).toBe('criterion')
    expect(loopStage({ ...base, step: 'apply' })).toBe('apply')
    expect(loopStage({ ...base, step: 'summary' })).toBe('summary')
    expect(loopStage({ ...base, phase: 'transfer', step: 'summary' })).toBe('summary')
    expect(LOOP_STAGES[LOOP_STAGES.length - 1].id).toBe('summary')
  })
})

describe('단계 전환 · 빈 상태', () => {
  it('focusLoopHead — 새 단계의 머리로 옮기고, 이미 머리에 있으면 다시 부르지 않는다', async () => {
    const { focusLoopHead } = await import('../LoopNextBar')
    let calls = 0
    const head = { focus: () => { calls++ }, ownerDocument: { activeElement: null as unknown } }
    const root = { querySelector: (sel: string) => (sel === '[data-loop-head]' ? head : null) } as unknown as ParentNode
    expect(focusLoopHead(root)).toBe(head)
    expect(calls).toBe(1)
    head.ownerDocument.activeElement = head
    focusLoopHead(root)
    expect(calls).toBe(1)
    expect(focusLoopHead({ querySelector: () => null } as unknown as ParentNode)).toBeNull()
    expect(focusLoopHead(null)).toBeNull()
  })
  it('LoopEmpty — 까닭 한 줄 + 보조 행동 하나(링크 · 단추), 검정 주 단추가 아니다', async () => {
    const { LoopEmpty, LOOP_EMPTY_TEXT } = await import('../LoopNextBar')
    for (const reason of ['no-pair', 'no-source', 'not-kept', 'no-criterion'] as const) {
      const html = renderToStaticMarkup(<LoopEmpty reason={reason} action={{ label: '다른 것 하기', onClick: noop }} />)
      expect(html).toContain(LOOP_EMPTY_TEXT[reason])
      expect(html).toContain('break-keep')
      expect(html).toContain('data-testid="loop-empty-action"')
      expect(html).not.toContain('없음')
      expect(html).not.toMatch(/primary/)
    }
    const link = renderToStaticMarkup(<LoopEmpty reason="no-criterion" action={{ label: '내가 담은 기준 모아 보기', href: '/csat/criteria' }} />)
    expect(link).toContain('href="/csat/criteria"')
    const dialog = renderToStaticMarkup(<LoopEmpty reason="no-pair" action={{ label: '고르기', onClick: noop, dialog: true }} />)
    expect(dialog).toContain('aria-haspopup="dialog"')
  })
  it('까닭 글에 내부 용어(쌍 · 슬러그 · src · null)가 없다', async () => {
    const { LOOP_EMPTY_TEXT } = await import('../LoopNextBar')
    for (const t of Object.values(LOOP_EMPTY_TEXT)) expect(t).not.toMatch(/쌍|슬러그|slug|src|null|transfer|criterion/i)
  })
})
