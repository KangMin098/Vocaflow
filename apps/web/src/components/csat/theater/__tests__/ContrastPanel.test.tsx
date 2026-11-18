// apps/web/src/components/csat/theater/__tests__/ContrastPanel.test.tsx
//
// 대조 — 블록이 정한 순서대로 서고(틀림 · 맞힘 · 건너뜀), 나머지 선지는 접혀 있고, 선택률 숫자는 어디에도 없다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { contrastOrder } from '@/lib/csat/attempts/contrast-order'
import type { TheaterBlock } from '@/lib/csat/theater'

import { ContrastPanel, CriterionLine } from '../ContrastPanel'

const blk = (key: string, body: string[]): TheaterBlock => ({ key, kind: key.includes('reject') ? 'reject' : 'answer', title: key, chips: [], body, quote: null })
const blocks = [blk('analysis:answer', ['정답 근거 설명']), ...[1, 2, 4, 5].map((n) => blk(`analysis:reject:${n}`, [`${n}번이 끌리는 이유`, `${n}번을 거르는 법`]))]
const placements = [{ id: 'answer', sentences: [6] }, { id: 'reject:2', sentences: [1, 2] }, { id: 'reject:5', sentences: [] }]
const noop = () => {}
const render = (o: Parameters<typeof contrastOrder>[0], outcome: Parameters<typeof ContrastPanel>[0]['outcome'], over: Partial<Parameters<typeof ContrastPanel>[0]> = {}) =>
  renderToStaticMarkup(<ContrastPanel order={contrastOrder(o)} outcome={outcome} blocks={blocks} placements={placements} picked={null} onPick={noop} foldedOpen={false} onFoldedOpen={noop} {...over} />)
const order = (html: string) => [...html.matchAll(/data-testid="contrast-(mine|answer|evidence|main|rest)-(\d)"/g)].map((m) => `${m[1]}:${m[2]}`)

describe('ContrastPanel', () => {
  it('틀렸을 때 — 내가 고른 선지 → 정답 근거 → 많이 고른 선지, 나머지는 접힘', () => {
    const html = render({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 }, { isCorrect: false, choice: 2, evidenceSentence: 1, evidenceMatch: false })
    expect(order(html)).toEqual(['mine:2', 'answer:3', 'main:5'])
    expect(html).toContain('data-case="wrong"')
    expect(html).toContain('2번이 끌리는 이유')
    expect(html).toContain('많이 고른 선지')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('1번이 끌리는 이유')
  })

  it('맞혔을 때 — 짚은 문장과 정답 근거의 일치 여부가 먼저', () => {
    const html = render({ skipped: false, choice: 3, correct: true, answer: 3, mainDistractor: 5 }, { isCorrect: true, choice: 3, evidenceSentence: 6, evidenceMatch: true })
    expect(order(html)).toEqual(['evidence:3', 'main:5'])
    expect(html).toContain('data-match="true"')
    expect(html).toContain('7번째 문장을 짚었고')
    const miss = render({ skipped: false, choice: 3, correct: true, answer: 3, mainDistractor: null }, { isCorrect: true, choice: 3, evidenceSentence: 0, evidenceMatch: false })
    expect(miss).toContain('1번째 문장을 짚었는데, 정답 근거는 7번째 문장')
  })

  it('건너뛰었을 때 — 정답 근거부터', () => {
    const html = render({ skipped: true, choice: null, correct: null, answer: 3, mainDistractor: 5 }, null)
    expect(order(html)).toEqual(['answer:3', 'main:5'])
    expect(html).toContain('data-case="skipped"')
  })

  it('나머지 선지를 펴면 접힌 선지가 번호 순으로 선다', () => {
    const html = render({ skipped: true, choice: null, correct: null, answer: 3, mainDistractor: 5 }, null, { foldedOpen: true })
    expect(order(html)).toEqual(['answer:3', 'main:5', 'rest:1', 'rest:2', 'rest:4'])
  })

  it('고른 선지는 눌린 상태로, 자리를 못 찾은 선지의 단추는 잠긴다', () => {
    const html = render({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 }, { isCorrect: false, choice: 2, evidenceSentence: null, evidenceMatch: null }, { picked: 2 })
    expect(html).toMatch(/aria-pressed="true"[^>]*data-testid="contrast-pick-2"/)
    expect(html).toMatch(/disabled=""[^>]*data-testid="contrast-pick-5"/)
  })

  it('선택률 숫자 · 퍼센트가 없다', () => {
    const html = render({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 }, { isCorrect: false, choice: 2, evidenceSentence: 1, evidenceMatch: false }, { foldedOpen: true })
    expect(html).not.toMatch(/%|선택률|정답률|0\.\d/)
  })

  it('정답이 없으면 대조 대신 안내 한 줄', () => {
    expect(render({ skipped: true, choice: null, correct: null, answer: null, mainDistractor: null }, null)).toContain('data-testid="contrast-empty"')
  })
})

describe('CriterionLine', () => {
  const item = { source: 'item' as const, label: '이 문항의 기준' as const, statement: '문항에서 얻은 기준', when: ['통하는 조건 A'], whenNot: ['안 통하는 조건 B'] }
  it('문항 기준과 유형 기준을 라벨로 가르고, 조건 두 줄을 함께 보인다', () => {
    const a = renderToStaticMarkup(<CriterionLine criterion={item} kept={false} onKeep={noop} />)
    expect(a).toContain('data-source="item"')
    expect(a).toContain('이 문항의 기준')
    expect(a).toContain('통하는 조건 A')
    expect(a).toContain('안 통하는 조건 B')
    expect(a).toContain('내 기준에 담기')
    expect(a).not.toContain('criterion-kept-link')
    const b = renderToStaticMarkup(<CriterionLine criterion={{ ...item, source: 'type', label: '이 유형의 기준', whenNot: [] }} kept onKeep={noop} />)
    expect(b).toContain('data-source="type"')
    expect(b).toContain('이 유형의 기준')
    expect(b).not.toContain('안 통하는 조건')
    expect(b).toMatch(/disabled=""[^>]*data-testid="criterion-keep"/)
    // 담은 뒤 — 담은 기준이 쌓이는 곳(내 기준)으로 가는 링크(E2E-A-1 · 이름은 S39)
    const link = b.match(/<a[^>]*data-testid="criterion-kept-link"[^>]*>내 기준<\/a>/)?.[0] ?? ''
    expect(link).toContain('href="/csat/formulas"')
  })
})

describe('대조 블록 — 라벨 구분 · 표기', () => {
  const labelled = [
    blk('analysis:answer', ['정답 근거 **굵게** 설명']),
    { ...blk('analysis:reject:2', ['끌리는 이유 하나', '끌리는 이유 둘', '거르는 법']), temptingCount: 2 },
    blk('analysis:reject:5', ['내용은 맞는 선지의 근거']),
  ]
  const html = renderToStaticMarkup(
    <ContrastPanel order={contrastOrder({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 })} outcome={{ isCorrect: false, choice: 2, evidenceSentence: 0, evidenceMatch: false }} blocks={labelled} placements={placements} picked={null} onPick={noop} foldedOpen={false} onFoldedOpen={noop} />,
  )
  it('오답 블록은 「왜 끌리나」 와 「어떻게 걸러내나」 를 각 묶음의 첫 문단에만 단다', () => {
    expect(html.match(/왜 끌리나/g)).toHaveLength(1)
    expect(html.match(/어떻게 걸러내나/g)).toHaveLength(1)
    expect(html.indexOf('왜 끌리나')).toBeLessThan(html.indexOf('끌리는 이유 하나'))
    expect(html.indexOf('끌리는 이유 둘')).toBeLessThan(html.indexOf('어떻게 걸러내나'))
    expect(html.indexOf('어떻게 걸러내나')).toBeLessThan(html.indexOf('거르는 법'))
  })
  it('끌리는 이유가 없는 블록(내용은 맞는 선지 등)과 정답 근거에는 라벨이 없다', () => {
    const main = html.slice(html.indexOf('data-testid="contrast-main-5"'))
    expect(main).toContain('내용은 맞는 선지의 근거')
    expect(main).not.toMatch(/왜 끌리나|어떻게 걸러내나/)
  })
  it('글에 남은 굵게 기호(**)는 걷어 낸다', () => {
    expect(html).toContain('정답 근거 굵게 설명')
    expect(html).not.toContain('**')
  })
  it('근거 불일치 문구의 조사', () => {
    const correct = renderToStaticMarkup(
      <ContrastPanel order={contrastOrder({ skipped: false, choice: 3, correct: true, answer: 3, mainDistractor: null })} outcome={{ isCorrect: true, choice: 3, evidenceSentence: 0, evidenceMatch: false }} blocks={labelled} placements={placements} picked={null} onPick={noop} foldedOpen={false} onFoldedOpen={noop} />,
    )
    expect(correct).toContain('정답 근거는 7번째 문장이에요.')
    expect(correct).not.toContain('문장예요')
  })
})
