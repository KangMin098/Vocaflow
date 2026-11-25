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
  it('V2 연결도는 학습자의 문장·선지 선택을 표시하고 정답으로 판정하지 않는다', () => {
    const h = html({ v2: true, typeId: 'R-INSERT', examChoice: 4, selectedSentence: 1 })
    expect(h).toContain('data-testid="judge-evidence-relation" data-connected="true"')
    expect(h).toContain('2번째 문장')
    expect(h).toContain('④ 선지')
    expect(h).toContain('내가 고른 연결이에요')
    expect(h).toContain('삽입문 앞과 뒤의 연결')
    expect(h).not.toMatch(/맞혔어요|틀렸어요|정답은/)
    expect(html({v2: true})).toContain('data-testid="judge-evidence-relation" data-connected="false"')
    expect(html()).not.toContain('judge-evidence-relation')
  })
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
    expect(html({ sentences: [] })).not.toContain('judge-sentences-failed')
  })

  it('문장 지도를 읽지 못했으면(E2E-A-2) 칸을 말없이 빼지 않는다 — 불러오지 못함 · 답만 저장됨 · 다시 불러오기', () => {
    const h = html({ sentences: [], sentencesFailed: true })
    expect(h).toContain('data-testid="judge-sentences-failed"')
    expect(h).toContain('문장 목록을 지금 불러오지 못했어요. 이대로 확정하면 근거 문장 없이 답만 저장돼요.')
    expect(tag(h, 'judge-sentences-retry')).not.toContain('disabled')
    expect(h).toContain('다시 불러오기')
    expect(tag(h, 'judge-submit')).toContain('disabled') // 답을 고르기 전에는 그대로 잠김
    // 문장이 있으면 실패 표시는 나오지 않는다
    expect(html({ sentencesFailed: true })).not.toContain('judge-sentences-failed')
  })

  it('문장 넣기 — 1번이 지문 위 상자의 주어진 문장이라고 밝힌다(번호는 그대로 · 작업 F author 2)', () => {
    const h = html({ givenFirst: true })
    expect(h).toContain('data-testid="judge-given-first"')
    expect(h).toContain('1번은 문제지에서 지문 위 상자에 따로 있는 「주어진 문장」 이에요.')
    expect(tag(h, 'judge-sentence-0')).toContain('aria-label="근거 1번째 문장(주어진 문장)"')
    expect(tag(h, 'judge-sentence-1')).toContain('aria-label="근거 2번째 문장"')
    expect(html()).not.toContain('judge-given-first')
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
