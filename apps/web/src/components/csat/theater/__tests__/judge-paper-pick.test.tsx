// apps/web/src/components/csat/theater/__tests__/judge-paper-pick.test.tsx
//
// 2차 ③ — 판단의 근거 문장: 문제지가 열려 있으면 지문 위에서 고르고(막대 없음), 여는 중엔 기다림, 없으면 막대 + 한 줄.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { JudgeFirst } from '../JudgeFirst'
import { judgePickMode, skeletonSentenceForRange } from '../judge-paper-pick'

const noop = () => {}
const html = (p: Partial<Parameters<typeof JudgeFirst>[0]> = {}) =>
  renderToStaticMarkup(<JudgeFirst sentences={[20, 25, 18]} pending={false} error={null} onSubmit={noop} onSkip={noop} v2 {...p} />)

describe('judge-paper-pick', () => {
  const passage = 'The cat sat on the mat. Dogs bark at the moon. Birds sing in trees.'
  const chars = [23, 22, 20]

  it('누른 문제지 범위 → 골격 문장 번호', () => {
    expect(skeletonSentenceForRange(passage, chars, { start: 0, end: 23 })).toBe(0)
    expect(skeletonSentenceForRange(passage, chars, { start: 24, end: 46 })).toBe(1)
    expect(skeletonSentenceForRange(passage, chars, { start: 47, end: passage.length })).toBe(2)
    expect(skeletonSentenceForRange(null, chars, { start: 0, end: 5 })).toBeNull()
  })

  it('방식: v2 에서 ready=문제지 · loading=기다림 · 그 밖·v1=막대', () => {
    expect(judgePickMode(true, 'ready')).toBe('paper')
    expect(judgePickMode(true, 'loading')).toBe('loading')
    expect(judgePickMode(true, 'missing')).toBe('bars')
    expect(judgePickMode(false, 'ready')).toBe('bars')
  })

  it('문제지가 열려 있으면 막대 목록 없이 「문제지에서 눌러 고르세요」', () => {
    const h = html({ paperStatus: 'ready' })
    expect(h).not.toContain('judge-sentence-')
    expect(h).toContain('data-testid="judge-paper-pick"')
    expect(h).toContain('문제지에서 그 문장을 눌러 고르세요.')
    expect(h).not.toContain('왼쪽 문제지')
  })

  it('문제지를 여는 중에는 막대 대신 기다림 표시', () => {
    const h = html({ paperStatus: 'loading' })
    expect(h).not.toContain('judge-sentence-')
    expect(h).toContain('data-testid="judge-paper-loading"')
    expect(h).toContain('aria-busy="true"')
  })

  it('문제지가 없으면 막대 + 한 줄', () => {
    const h = html({ paperStatus: 'missing' })
    expect(h.match(/data-testid="judge-sentence-/g)).toHaveLength(3)
    expect(h).toContain('문제지를 열면 문장을 직접 고를 수 있어요.')
  })

  it('정답 · 근거 번호를 담지 않는다', () => {
    const h = html({ paperStatus: 'ready' })
    expect(h).not.toMatch(/answer|정답/)
  })
})
