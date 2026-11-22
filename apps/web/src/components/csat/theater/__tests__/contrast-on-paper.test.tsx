// apps/web/src/components/csat/theater/__tests__/contrast-on-paper.test.tsx
// 3차 ⑦⑧ — 대조를 지문 위에서(정답 근거 · 끌린 구절 · 깜빡일 자리 조각) · 대조 카드는 굵은 한 문장 + 「자세히」
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { contrastOrder } from '@/lib/csat/attempts/contrast-order'
import type { TheaterBlock } from '@/lib/csat/theater'

import { ContrastPanel, splitGist } from '../ContrastPanel'
import type { Criterion } from '@/lib/csat/attempts/criterion'
import { CriterionCard } from '../CriterionCard'
import { toneParts } from '../ItemPaper'

const blk = (key: string, body: string[], temptingCount?: number): TheaterBlock => ({ key, kind: key.includes('reject') ? 'reject' : 'answer', title: key, chips: [], body, quote: null, temptingCount })
const blocks = [
  blk('analysis:answer', ['요청 문장이 하나뿐이다. 나머지는 칭찬과 기대다.']),
  blk('analysis:reject:1', ['명사가 겹쳐 끌린다. 3번 문장이 그 예다.', '4번 문장은 참가 요청이다. 발표 표현이 없다.'], 1),
]
const placements = [{ id: 'answer', sentences: [3] }, { id: 'reject:1', sentences: [2] }]
const render = (onPaper: boolean) => renderToStaticMarkup(
  <ContrastPanel order={contrastOrder({ skipped: false, choice: 1, correct: false, answer: 3, mainDistractor: null })} outcome={{ isCorrect: false, choice: 1, evidenceSentence: null, evidenceMatch: null }}
    blocks={blocks} placements={placements} picked={null} onPick={() => {}} foldedOpen={false} onFoldedOpen={() => {}} v2 sentenceCount={8} onPaper={onPaper} />,
)

describe('splitGist', () => {
  it('첫 문장과 나머지를 가른다', () => {
    expect(splitGist('하나다. 둘이다.')).toEqual({ head: '하나다.', rest: '둘이다.' })
    expect(splitGist('한 문장뿐')).toEqual({ head: '한 문장뿐', rest: '' })
  })
})

describe('ContrastPanel v2 한 줄 먼저(⑧)', () => {
  it('끌린 까닭 · 걸러내는 법 · 정답인 까닭은 첫 문장만 보이고 나머지는 「자세히」 뒤에 접힌다', () => {
    const html = render(false)
    expect(html).toContain('명사가 겹쳐 끌린다.')
    expect(html.match(/data-testid="gist-more-(tempting|reject|answer)"/g)).toHaveLength(3)
    expect(html).toMatch(/aria-expanded="false"[^>]*data-testid="gist-more-tempting"/)
    expect(html).toMatch(/hidden="">3번 문장이 그 예다\./)
  })
  it('지문 위 대조면 자리 띠를 빼고, 비추기 단추 대신 카드 머리가 지문의 그 자리를 비춘다(4차 ②)', () => {
    expect(render(false)).toContain('data-testid="contrast-strip"')
    const html = render(true)
    expect(html).not.toContain('data-testid="contrast-strip"')
    expect(html).not.toContain('왼쪽에')
    expect(html).not.toContain('>지문에서 이 자리 보기<')
    expect(html).toMatch(/data-testid="contrast-pick-3" aria-label="정답 선지 ③ — 지문에서 이 자리 보기"/)
    expect(html).toContain('빨간 점선 · 끌린 자리')
    expect(html).toContain('초록 밑줄 · 근거')
  })
  it('정답 카드는 「정답인 까닭 보기」 줄로 접힌다(좁은 화면 · 4차 ⑤)', () => {
    const html = render(true)
    expect(html).toMatch(/aria-expanded="false"[^>]*data-testid="contrast-answer-unfold"[^>]*>정답인 까닭 보기/)
    expect(html).toMatch(/data-role="answer"[^>]*data-folded="true"/)
  })
})

describe('toneParts(⑦)', () => {
  it('정답 · 끌림 · 깜빡 범위를 겹치지 않는 조각으로 나누고 잘못된 범위는 버린다', () => {
    const parts = toneParts('abcdefghij', 0, 10, { answer: [{ start: 2, end: 5 }], lure: [{ start: 4, end: 7 }, { start: 8, end: 99 }], flash: [{ start: 2, end: 5 }], flashKey: 1 })
    expect(parts.map((p) => [p.text, p.answer, p.lure, p.flash])).toEqual([
      ['ab', false, false, false],
      ['cd', true, false, true],
      ['e', true, false, true], // 겹치면 근거 초록만(한 자리에 표시 하나)
      ['fg', false, true, false],
      ['hij', false, false, false],
    ])
  })
})

describe('⑮ 빈 칸 숨김', () => {
  it('끌린 까닭이 없는 선지는 「걸러내는 법」 만 · 자료가 없는 선지는 두 칸 다 숨김', () => {
    const order = contrastOrder({ skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: null })
    const only = [blk('analysis:answer', ['정답.']), blk('analysis:reject:2', ['어법상 틀린 꼴이다.'])]
    const html = renderToStaticMarkup(<ContrastPanel order={order} outcome={{ isCorrect: false, choice: 2, evidenceSentence: null, evidenceMatch: null }} blocks={only} placements={[]} picked={null} onPick={() => {}} foldedOpen={false} onFoldedOpen={() => {}} v2 />)
    expect(html).not.toContain('끌린 까닭')
    expect(html).not.toContain('아직 없음')
    expect(html).toContain('걸러내는 법')
    const none = renderToStaticMarkup(<ContrastPanel order={order} outcome={{ isCorrect: false, choice: 2, evidenceSentence: null, evidenceMatch: null }} blocks={[only[0]]} placements={[]} picked={null} onPick={() => {}} foldedOpen={false} onFoldedOpen={() => {}} v2 />)
    expect(none).not.toContain('끌린 까닭')
    expect(none).not.toContain('걸러내는 법')
  })
})

describe('⑮ 기준 모양', () => {
  const c = (source: 'item' | 'type'): Criterion => ({ source, label: source === 'item' ? '이 문항의 기준' : '이 유형의 기준', statement: '요청 문장을 찾는다.', when: ['편지'], whenNot: [] })
  it('문항별은 카드(고쳐 쓰기) · 유형 공통은 옅은 한 줄(조건 · 입력 없음)', () => {
    const item = renderToStaticMarkup(<CriterionCard criterion={c('item')} kept={false} onKeep={() => {}} />)
    expect(item).toContain('criterion-mine')
    const type = renderToStaticMarkup(<CriterionCard criterion={c('type')} kept={false} onKeep={() => {}} />)
    expect(type).toContain('data-source="type"')
    expect(type).not.toContain('criterion-mine')
    expect(type).not.toContain('통하는 조건')
  })
})
