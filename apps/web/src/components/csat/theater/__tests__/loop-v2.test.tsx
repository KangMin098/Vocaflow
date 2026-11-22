// apps/web/src/components/csat/theater/__tests__/loop-v2.test.tsx
//
// CSAT_ANALYSIS_V2 — 대조의 한눈 견줌 · 근거 자리 띠 · 접힘, 판단의 물러난 해설 링크, 「이 문항에서 얻은 것」 카드.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { contrastOrder } from '@/lib/csat/attempts/contrast-order'
import { loopSummary } from '@/lib/csat/attempts/loop-summary'
import type { TheaterBlock } from '@/lib/csat/theater'

import { ContrastPanel } from '../ContrastPanel'
import { JudgeFirst } from '../JudgeFirst'
import { LoopEmpty } from '../LoopNextBar'
import { LoopSummaryCard, pickLoopNext } from '../LoopSummaryCard'

const blk = (key: string, body: string[], temptingCount = 0): TheaterBlock => ({ key, kind: key.includes('reject') ? 'reject' : 'answer', title: key, chips: [], body, quote: null, temptingCount })
const blocks = [blk('analysis:answer', ['정답 근거 설명']), ...[1, 2, 4, 5].map((n) => blk(`analysis:reject:${n}`, [`${n}번이 끌리는 이유`, `${n}번을 거르는 법`], 1))]
const placements = [{ id: 'answer', sentences: [6] }, { id: 'reject:2', sentences: [1] }]
const noop = () => {}

describe('ContrastPanel v2', () => {
  it('틀림 — 내 선지 ↔ 정답 선지 나란히, 많이 고른 선지 포함 나머지는 접힘', () => {
    const html = renderToStaticMarkup(
      <ContrastPanel v2 sentenceCount={8} order={contrastOrder({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 })} outcome={{ isCorrect: false, choice: 2, evidenceSentence: 1, evidenceMatch: false }} blocks={blocks} placements={placements} picked={null} onPick={noop} foldedOpen={false} onFoldedOpen={noop} />,
    )
    expect(html).toContain('data-testid="contrast-versus"')
    expect(html).toContain('data-testid="contrast-mine-2"')
    expect(html).toContain('data-testid="contrast-answer-3"')
    expect(html).toContain('2번이 끌리는 이유')
    expect(html).toContain('2번을 거르는 법')
    expect(html).not.toContain('5번이 끌리는 이유')
    expect(html).toContain('나머지 선지 ① ④ ⑤ 보기')
    // 띠: 짚은 1번 · 근거 6번 — 글자로도 밝힌다
    expect(html).toMatch(/data-mine="true"[^>]*data-testid="strip-1"/)
    expect(html).toMatch(/data-answer="true"[^>]*data-testid="strip-6"/)
    expect(html).toContain('내가 짚은 문장 2번째')
    expect(html).toContain('정답 근거 7번째 문장')
  })
  it('맞힘 — 정답 선지 하나만, 견줌 없음', () => {
    const html = renderToStaticMarkup(
      <ContrastPanel v2 order={contrastOrder({ skipped: false, choice: 3, correct: true, answer: 3, mainDistractor: 2 })} outcome={{ isCorrect: true, choice: 3, evidenceSentence: 6, evidenceMatch: true }} blocks={blocks} placements={placements} picked={null} onPick={noop} foldedOpen={false} onFoldedOpen={noop} />,
    )
    expect(html).not.toContain('contrast-versus')
    expect(html).toContain('답도 근거 문장도 맞았어요')
    expect(html).not.toContain('contrast-strip')
  })
  it('v2 가 아니면 옛 화면 그대로', () => {
    const html = renderToStaticMarkup(
      <ContrastPanel order={contrastOrder({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 })} outcome={{ isCorrect: false, choice: 2, evidenceSentence: 1, evidenceMatch: false }} blocks={blocks} placements={placements} picked={null} onPick={noop} foldedOpen={false} onFoldedOpen={noop} />,
    )
    expect(html).not.toContain('data-v2')
    expect(html).toContain('data-testid="contrast-main-5"')
  })
})

describe('JudgeFirst v2', () => {
  it('해설 보기는 작은 글 링크로 물러난다', () => {
    const html = renderToStaticMarkup(<JudgeFirst v2 sentences={[10, 20]} pending={false} error={null} onSubmit={noop} onSkip={noop} />)
    expect(html).toContain('판단 없이 바로 해설 보기')
    expect(html.indexOf('judge-submit')).toBeLessThan(html.indexOf('judge-skip'))
  })
})

describe('LoopSummaryCard', () => {
  it('네 줄 · 자료 없으면 「아직 없음」', () => {
    const now = new Date(2026, 10, 22)
    const full = renderToStaticMarkup(<LoopSummaryCard summary={loopSummary({ outcome: { isCorrect: false, evidenceMatch: false, choice: 2 }, temptingLine: '끌린 한 줄', answerSentences: [6], criterion: '기준 한 줄', now })} />)
    expect(full).toContain('이 문항에서 얻은 것')
    expect(full).toContain('내가 끌린 까닭')
    expect(full).toContain('를 고른 까닭: 끌린 한 줄')
    expect(full.indexOf('기준 한 줄</p>')).toBeLessThan(full.indexOf('내가 끌린 까닭'))
    expect(full).toContain('7번째 문장')
    expect(full).toContain('11월 23일(월)</b>')
    const empty = renderToStaticMarkup(<LoopSummaryCard summary={loopSummary({ outcome: null, temptingLine: null, answerSentences: [], criterion: null, now })} />)
    expect(empty.match(/아직 없음/g)?.length).toBe(4)
  })
  it('기준 자료가 없으면 까닭 한 줄 + 보조 행동으로 · 머리는 포커스 받는 자리', () => {
    const now = new Date(2026, 10, 22)
    const html = renderToStaticMarkup(
      <LoopSummaryCard
        summary={loopSummary({ outcome: null, temptingLine: null, answerSentences: [], criterion: null, now })}
        criterionEmpty={<LoopEmpty reason="no-criterion" action={{ label: '내가 담은 기준 모아 보기', href: '/csat/criteria' }} />}
      />,
    )
    expect(html.match(/아직 없음/g)?.length).toBe(3)
    expect(html).toContain('data-testid="loop-empty-no-criterion"')
    expect(html).toMatch(/<h3[^>]*data-loop-head/)
  })
  it('담지 않은 기준은 문장을 크게 보이고 보조 단추로 담는다 · 담았으면 단추 없음', () => {
    const now = new Date(2026, 10, 22)
    const open = renderToStaticMarkup(<LoopSummaryCard onKeepCriterion={noop} next={pickLoopNext({ apply: null })} summary={loopSummary({ outcome: null, temptingLine: null, answerSentences: [], criterion: '이 문항의 기준', criterionKept: false, now })} />)
    expect(open).toContain('이 문항의 기준</p>')
    expect(open).toContain('data-testid="loop-summary-keep"')
    expect(open.match(/data-testid="loop-summary-next"/g)?.length).toBe(1)
    const kept = renderToStaticMarkup(<LoopSummaryCard onKeepCriterion={noop} summary={loopSummary({ outcome: null, temptingLine: null, answerSentences: [], criterion: '내 말 기준', criterionKept: true, now })} />)
    expect(kept).toContain('내 말 기준</p>')
    expect(kept).not.toContain('loop-summary-keep')
  })
  it('끌린 까닭 전체는 「자세히」 에 그대로 · 다음 단추 하나', () => {
    const now = new Date(2026, 10, 22)
    const long = '선지의 명사가 지문의 낱말과 '.repeat(4) + '그대로 겹쳐서, 3번 문장을 선수 명단 발표로 읽게 된다. 둘째 문장.'
    const next = pickLoopNext({ apply: { href: '/csat/item/x', kind: 'pair' } })
    const html = renderToStaticMarkup(<LoopSummaryCard next={next} summary={loopSummary({ outcome: { isCorrect: false, evidenceMatch: null, choice: 1 }, temptingLine: long, answerSentences: [0], criterion: 'c', now })} />)
    expect(html).toContain(long)
    expect(html).not.toContain('…')
    expect(html).toContain('<summary>자세히</summary>')
    expect(html.match(/data-testid="loop-summary-next"/g)?.length).toBe(1)
    expect(html).toContain('같은 설계의 다른 문항으로 →')
  })
  it('pickLoopNext — 짝 → 오답 다음 → /csat', () => {
    expect(pickLoopNext({ apply: null, wrongNextHref: '/csat/item/w' })).toMatchObject({ href: '/csat/item/w', kind: 'wrong' })
    expect(pickLoopNext({ apply: null })).toMatchObject({ href: '/csat', kind: 'home' })
  })
})
