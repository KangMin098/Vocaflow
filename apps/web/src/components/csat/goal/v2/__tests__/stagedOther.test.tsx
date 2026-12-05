// apps/web/src/components/csat/goal/v2/__tests__/stagedOther.test.tsx
// 지칭 유형의 볼 곳 · 표시 유지, 밑줄 고르기 · 순서 · 넣기 문항의 틀린 뒤 차례(지문 남김 → 나란히 → 까닭)
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { DcpPlayer } from '@/components/practice/DcpPlayer'
import type { DcpChoicePayload, DcpItem } from '@/lib/learner/dcp'
import { guideRegionsOf, referentRanges } from '../stagedRead'
import { guidedFor, lessonStage } from '../StagedChoice'
import { orderAnswerOf } from '../StagedWrongOther'

const REF = 'Tom met his brother at the station. He was tired after the trip. The brother smiled at him. Then they walked home together.'
const marks = [
  { label: '(a)', phrase: 'He was tired', expression: 'He' },
  { label: '(b)', phrase: 'smiled at him', expression: 'him' },
]
const refer: DcpChoicePayload = { passage: REF, choices: ['(a)', '(b)', '(c)', '(d)', '(e)'], stemKo: '가리키는 대상이 다른 것은?', underline: null, summarySentence: null, marks } as DcpChoicePayload
const item = (type: DcpItem['type'], payload: DcpItem['payload']): DcpItem => ({ id: `i-${type}`, type, paragraphIdx: 0, payload })
const ctx = (answerKey: Record<string, unknown>, submitted: Record<string, unknown>) => ({ result: { ok: true as const, correct: false, attemptId: 'a', answerKey }, submitted, causes: <p>칩</p>, next: <button type="button">다음 문항</button> })

describe('지칭 — 볼 곳 · 표시 유지', () => {
  it('지칭어 자리는 화면과 같은 규칙으로', () => {
    expect(referentRanges(REF, marks).map((r) => [REF.slice(r.start, r.end), r.label])).toEqual([['He', '(a)'], ['him', '(b)']])
  })
  it('판단 1 지칭어 문장 · 판단 2 앞뒤 문장 · 판단 3 지칭어 + 선지', () => {
    const g = guideRegionsOf('refer', refer)!
    expect(g).not.toBeNull()
    expect(g[0].passage.map(([a, b]) => REF.slice(a, b))).toEqual(['He was tired after the trip.', 'The brother smiled at him.'])
    expect(g[1].passage.map(([a, b]) => REF.slice(a, b))).toEqual(['Tom met his brother at the station.', 'Then they walked home together.'])
    expect(g[2].passage.map(([a, b]) => REF.slice(a, b))).toEqual(['He', 'him'])
    expect(g[2].choices).toBe(true)
    expect(guidedFor('refer', [item('refer', refer)])).toBe(true)
  })
  it('표시가 없으면 지금 방식', () => {
    expect(guideRegionsOf('refer', { ...refer, marks: null })).toBeNull()
  })
  it('풀기 전 화면에 (a)(b) 표시와 판단 단계가 함께', () => {
    const html = renderToStaticMarkup(<DcpPlayer items={[item('refer', refer)]} stage={lessonStage()} />)
    expect(html).toContain('staged-guide')
    expect(html).toContain('data-refer="true"')
    expect(html).toContain('(a)')
    expect(html).toContain('(b)')
  })
  it('틀린 뒤 해설 인용이 지칭어 자리에 걸려도 표시를 잃지 않는다', () => {
    const el = lessonStage().wrong!(item('refer', refer), ctx({ answer: 2, rationale_ko: '정답 ②. "smiled at him"의 him은 Tom이다.' }, { choice: 1 }))
    const html = renderToStaticMarkup(<>{el}</>)
    expect(html).toContain('data-refer="true"')
    expect(html).toContain('(a)')
  })
})

describe('밑줄 고르기 · 순서 · 넣기 — 틀린 뒤 차례', () => {
  const under = { sentences: ['Plants need light.', 'They grow slowly in the dark.'], underlines: [
    { word: 'need', label: '①', sentenceIdx: 0, tokenIdx: null }, { word: 'light', label: '②', sentenceIdx: 0, tokenIdx: null },
    { word: 'grow', label: '③', sentenceIdx: 1, tokenIdx: null }, { word: 'slowly', label: '④', sentenceIdx: 1, tokenIdx: null }, { word: 'dark', label: '⑤', sentenceIdx: 1, tokenIdx: null },
  ], stemKo: '어색한 것은?' } as unknown as Parameters<typeof item>[1]
  it('밑줄 고르기: 지문 남김 · 나란히(내가 고른 ③ grow · 정답 ④ slowly) · 해설은 다음 덩어리', () => {
    const el = lessonStage().wrong!(item('vocab_choice', under), ctx({ position: 4, original: 'quickly', explanation_ko: '정답 ④. 어둠에서는 빨리 자란다. 오답: ③은 맞는 말이다.' }, { choice: 3 }))
    const html = renderToStaticMarkup(<>{el}</>)
    expect(html).toContain('data-kind="underline"')
    expect(html).toContain('staged-passage')
    expect(html).toContain('Plants need light.'.slice(0, 6))
    expect(html).toContain('data-chunk="pair"')
    expect(html).toContain('③ grow')
    expect(html).toContain('④ slowly')
    expect(html).toContain('원래 낱말 quickly')
    expect(html).not.toContain('staged-why')
    expect(html).toContain('다음 — 정답의 까닭')
    expect(html).toContain('3. 내가 고른 자리')
  })
  it('순서: 정답 차례는 source_order 로(채점과 같은 뜻)', () => {
    expect(orderAnswerOf({ source_order: [2, 0, 1] }, 3)).toEqual([1, 2, 0])
    const el = lessonStage().wrong!(item('order', { presented: ['가', '나', '다'] }), ctx({ source_order: [2, 0, 1], explanation_ko: '해설' }, { order: [0, 1, 2] }))
    const html = renderToStaticMarkup(<>{el}</>)
    expect(html).toContain('data-kind="order"')
    expect(html).toContain('(A) → (B) → (C)')
    expect(html).toContain('(B) → (C) → (A)')
  })
  it('넣기: 내가 넣은 자리 · 정답 자리', () => {
    const el = lessonStage().wrong!(item('insert', { remaining: ['One sentence here.', 'Two sentence here.'], insert_sentence: 'New one.', gap_count: 3 }), ctx({ position: 2, explanation_ko: '해설' }, { position: 0 }))
    const html = renderToStaticMarkup(<>{el}</>)
    expect(html).toContain('data-kind="insert"')
    expect(html).toContain('맨 앞')
    expect(html).toContain('Two sentence here.')
  })
  it('정답 키를 읽지 못하면 기본 화면(null)', () => {
    expect(lessonStage().wrong!(item('order', { presented: ['가', '나'] }), ctx({}, { order: [0, 1] }))).toBeNull()
  })
})
