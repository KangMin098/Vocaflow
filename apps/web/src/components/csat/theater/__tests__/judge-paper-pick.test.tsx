// apps/web/src/components/csat/theater/__tests__/judge-paper-pick.test.tsx
//
// 2차 ③ — 판단의 근거 문장: 문제지가 열려 있으면 지문 위에서 고르고(막대 없음), 여는 중엔 기다림, 없으면 막대 + 한 줄.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { JudgeFirst } from '../JudgeFirst'
import { judgePaperStatus, judgePickMode, skeletonSentenceForRange } from '../judge-paper-pick'
import { PaperSentencePassage } from '../ItemPaper'
import { paperVisible } from '../loop-layout'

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

  it('정답과 정답 근거의 특정 번호를 미리 담지 않는다', () => {
    const h = html({ paperStatus: 'ready' })
    // 「확정한 뒤 정답 근거와 견주기」 같은 일반 안내는 정답 공개가 아니다.
    expect(h).not.toMatch(/data-(?:answer|correct|solution)=|answerChoice|answerNo/)
    expect(h).not.toMatch(/정답(?:은|[:：])\s*[①②③④⑤1-5]|정답\s*근거\s*\d+(?:번째|번)/)
  })
})

describe('문제지 위 문장 단추(F 걷기 data-sentence 0 재현)', () => {
  const passage = 'Cats sleep a lot. Dogs bark at night. Birds sing.'
  it('문장마다 data-sentence 단추 — 버튼이라 Enter · Space 로도 고른다', () => {
    const h = renderToStaticMarkup(<PaperSentencePassage passage={passage} isSelected={() => false} onSelect={noop} renderText={(a, b) => passage.slice(a, b)} />)
    expect(h.match(/<button type="button"[^>]*data-sentence="\d"/g)).toHaveLength(3)
    expect(h).toContain('data-sentence="1"')
    expect(h).toContain('data-sentence="3"')
    expect(h).toContain('aria-pressed="false"')
    expect(h).not.toMatch(/answer|정답/)
  })
  it('좁은 화면에서 문제지가 접혀 있으면 막대 + 한 줄 · 보이면 문제지에서 고름', () => {
    expect(judgePaperStatus('ready', false)).toBe('missing')
    expect(judgePaperStatus('ready', true)).toBe('ready')
    expect(judgePaperStatus('loading', false)).toBe('loading')
    const h = html({ paperStatus: judgePaperStatus('ready', paperVisible(false, true)) })
    expect(h.match(/data-testid="judge-sentence-/g)).toHaveLength(3)
    expect(h).toContain('문제지를 열면 문장을 직접 고를 수 있어요.')
    expect(judgePickMode(true, judgePaperStatus('ready', paperVisible(false, false)))).toBe('paper')
  })

  it('어법(밑줄 근거) — 문제지 · 막대 대신 밑줄 ①~⑤, 버튼은 그 밑줄의 문장으로 짚는다', () => {
    const h = html({ paperStatus: 'ready', paperPick: true, underlines: [2, 3, 4, 5, 6] })
    expect(h).toContain('data-testid="judge-underline-pick"')
    expect(h).not.toContain('judge-paper-pick')
    expect(h).not.toContain('judge-sentence-')
    expect(h).toContain('aria-label="근거 밑줄 3번(5번째 문장)"')
    expect(h).toContain('data-testid="judge-underline-5"')
    // 고른 문장이 밑줄이면 범례에 그 밑줄 번호
    expect(html({ underlines: [2, 3, 4, 5, 6], selectedSentence: 4 })).toContain('그 답을 가른 밑줄 하나 · ③')
  })
})
