// apps/web/src/components/csat/theater/__tests__/JudgeFirst.test.tsx
//
// 판단 먼저 — 고르기 전에는 확정이 잠기고 건너뛰기는 늘 열려 있다. 시험 기록 채움은 답을 바꾸지 못한다. 이 칸에는 정답이 없다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { JudgeFirst } from '../JudgeFirst'

const noop = () => {}
const html = (p: Partial<Parameters<typeof JudgeFirst>[0]> = {}) =>
  renderToStaticMarkup(<JudgeFirst sentences={[40, 80, 20]} pending={false} error={null} onSubmit={noop} onSkip={noop} {...p} />)
const tag = (h: string, testid: string) => h.match(new RegExp(`<button[^>]*data-testid="${testid}"[^>]*>`))?.[0] ?? ''

describe('JudgeFirst', () => {
  it('답 다섯 · 문장 막대 · 확정(잠김) · 바로 해설 보기(열림)', () => {
    const h = html()
    for (const n of [1, 2, 3, 4, 5]) expect(h).toContain(`data-testid="judge-choice-${n}"`)
    expect(h.match(/data-testid="judge-sentence-/g)).toHaveLength(3)
    expect(tag(h, 'judge-submit')).toContain('disabled')
    expect(tag(h, 'judge-skip')).not.toContain('disabled')
    expect(h).toContain('바로 해설 보기')
  })

  it('문장 지도가 없으면 근거 문장 칸 없이 답만 받는다', () => {
    expect(html({ sentences: [] })).not.toContain('judge-sentence-')
  })

  it('시험 기록 채움 — 고른 답이 눌린 채 잠기고 확정이 열린다', () => {
    const h = html({ examChoice: 4 })
    expect(h).toContain('data-origin="exam"')
    expect(h).toContain('시험에서 고른 답')
    expect(tag(h, 'judge-choice-4')).toContain('aria-pressed="true"')
    expect(tag(h, 'judge-choice-4')).toContain('disabled')
    expect(tag(h, 'judge-submit')).not.toContain('disabled')
  })

  it('시험 기록 채움 — 확신도를 다시 묻지 않고, 응답지의 표시(헷갈림 · 찍음 · 못 풂)만 사실 그대로 한 줄로 보인다(S8)', () => {
    const guess = html({ examChoice: 4, examMark: 'guess' })
    expect(guess).not.toContain('judge-confidence-')
    expect(guess).toMatch(/data-testid="judge-exam-mark" data-mark="guess"[^>]*>응답지에 「찍음」 으로 표시한 문항이에요\./)
    expect(html({ examChoice: 4, examMark: 'timeout' })).toContain('「시간이 없어 못 풂」')
    expect(html({ examChoice: 4, examMark: 'unsure' })).toContain('「헷갈림」')
    // 표시가 없으면(sure · null) 아무 말도 하지 않는다 · 앱 안의 판단에는 표시 줄이 없고 확신도 칸이 있다
    expect(html({ examChoice: 4, examMark: 'sure' })).not.toContain('judge-exam-mark')
    expect(html({ examChoice: 4 })).not.toContain('judge-exam-mark')
    const app = html({ examMark: 'guess' })
    expect(app).not.toContain('judge-exam-mark')
    expect(app).toContain('judge-confidence-guess')
  })

  it('채점 중에는 두 단추가 잠기고, 실패 사유는 alert 로 읽힌다', () => {
    const h = html({ pending: true, error: '지금은 채점하지 못했어요' })
    expect(tag(h, 'judge-skip')).toContain('disabled')
    expect(h).toContain('role="alert"')
  })

  it('정답 · 정오를 말하는 글자가 없다', () => {
    expect(html({ examChoice: 2, phase: 'delayed' })).not.toMatch(/정답|맞혔|틀렸/)
  })
})
