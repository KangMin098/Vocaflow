// apps/web/src/components/csat/goal/v2/__tests__/stagedRead.test.tsx
// 꼭지 단계 재생 — 볼 곳 규칙 · 해설 자르기(글자 불변) · 인용 밝히기 · 틀린 뒤 차례 · DcpPlayer 기본 화면 불변
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { DcpPlayer } from '@/components/practice/DcpPlayer'
import type { DcpChoicePayload, DcpItem } from '@/lib/learner/dcp'
import { guideRegionsOf, piecesOf, quoteRanges, sentenceRanges, splitExplanation } from '../stagedRead'
import { guidedFor, lessonStage, wrongChunksOf } from '../StagedChoice'
import { judgmentRoute } from '../judgment-routes'
import { lectureL5 } from '@/lib/csat/lecture/guide-scripts'

const IMP = 'People often praise speed. But a river that runs too fast carves no valley. Depth needs time to settle. So we should slow down.'
const imp: DcpChoicePayload = { passage: IMP, choices: ['가', '나', '다', '라', '마'], stemKo: '밑줄 친 부분이 의미하는 바는?', underline: 'a river that runs too fast carves no valley', summarySentence: null }
const EXP = '정답 ④. 앞 문장의 "praise speed"와 뒤 문장의 "Depth needs time to settle"이 대조된다. 오답: ①은 속도를 칭찬하는 쪽이다. ②·③은 강의 문자 그대로의 뜻이다. ⑤는 지문에 없다.'

describe('볼 곳 — 유형 규칙', () => {
  it('문장 범위', () => {
    expect(sentenceRanges(IMP).map(([s, e]) => IMP.slice(s, e))).toEqual(['People often praise speed.', 'But a river that runs too fast carves no valley.', 'Depth needs time to settle.', 'So we should slow down.'])
  })
  it('함축: 밑줄 → 밑줄 앞뒤 문장 → 선지', () => {
    const r = guideRegionsOf('implication', imp)!
    expect(r[0].passage.map(([s, e]) => IMP.slice(s, e))).toEqual([imp.underline])
    expect(r[1].passage.map(([s, e]) => IMP.slice(s, e))).toEqual(['People often praise speed.', 'Depth needs time to settle.'])
    expect(r[2].passage.map(([s, e]) => IMP.slice(s, e))).toEqual([imp.underline])
    expect(r[2].choices).toBe(true)
  })
  it('밑줄이 지문에 없으면 null(지금 방식)', () => {
    expect(guideRegionsOf('implication', { ...imp, underline: 'not here' })).toBeNull()
  })
  it('빈칸: 빈칸 문장 → 앞뒤 → 선지 · 빈칸 표시가 없으면 null', () => {
    const t = 'A starts. We need _____ to grow. B ends.'
    const r = guideRegionsOf('blank', { passage: t, underline: null, summarySentence: null })!
    expect(r[0].passage.map(([s, e]) => t.slice(s, e))).toEqual(['We need _____ to grow.'])
    expect(r[1].passage.map(([s, e]) => t.slice(s, e))).toEqual(['A starts.', 'B ends.'])
    expect(r[2].passage.map(([s, e]) => t.slice(s, e))).toEqual(['We need _____ to grow.'])
    expect(guideRegionsOf('blank', { passage: 'No gap here.', underline: null, summarySentence: null })).toBeNull()
  })
  it('무관한 문장: 도입 → 번호 문장 → 전체', () => {
    const t = 'Intro sentence here. ① One. ② Two. ③ Three. ④ Four. ⑤ Five.'
    const r = guideRegionsOf('irrelevant', { passage: t, underline: null, summarySentence: null })!
    expect(t.slice(...r[0].passage[0]!)).toBe('Intro sentence here.')
    expect(t.slice(...r[1].passage[0]!)).toBe('① One. ② Two. ③ Three. ④ Four. ⑤ Five.')
  })
  it('글의 순서: 주어진 글의 끝 → 문단 첫 문장 → 전체', () => {
    const t = 'Given one. Given end.\n\n(A) A first. A second.\n\n(B) B first.\n\n(C) C first. C more.'
    const r = guideRegionsOf('order_choice', { passage: t, underline: null, summarySentence: null })!
    expect(r[0].passage.map((x) => t.slice(...x))).toEqual(['Given end.'])
    expect(r[1].passage.map((x) => t.slice(...x))).toEqual(['(A) A first.', '(B) B first.', '(C) C first.'])
  })
  it('규칙이 없는 유형(요지 · 주제 · 제목 · 주장 · 목적 · 심경 · 지칭)은 null', () => {
    for (const t of ['main_point', 'topic', 'title', 'claim', 'purpose', 'mood', 'refer', 'long_reference']) expect(guideRegionsOf(t, imp)).toBeNull()
  })
})

describe('해설 자르기 — 글자를 바꾸지 않는다', () => {
  it('정답 까닭 / 선지별 · 이어 붙이면 원문', () => {
    const sp = splitExplanation(EXP)!
    expect(sp.pieces.join('')).toBe(EXP)
    expect(sp.answer).toBe('정답 ④. 앞 문장의 "praise speed"와 뒤 문장의 "Depth needs time to settle"이 대조된다.')
    expect(sp.choices[1]).toBe('①은 속도를 칭찬하는 쪽이다.')
    expect(sp.choices[2]).toBe('②·③은 강의 문자 그대로의 뜻이다.')
    expect(sp.choices[3]).toBe(sp.choices[2])
    expect(sp.choices[5]).toBe('⑤는 지문에 없다.')
    for (const v of Object.values(sp.choices)) expect(EXP).toContain(v)
  })
  it('「오답」 표지가 없거나 번호로 시작하지 않으면 null(한 덩어리)', () => {
    expect(splitExplanation('정답은 ④다. 나머지는 지문과 다르다.')).toBeNull()
    expect(splitExplanation('정답 ④. 오답: 나머지는 지문과 다르다.')).toBeNull()
    expect(splitExplanation(null)).toBeNull()
  })
  it('같은 번호가 이어진 두 조각이면 하나로 · 떨어져 있으면 null', () => {
    expect(splitExplanation('정답 ④. 오답: ①은 틀린다. ①은 또 틀린다.')!.choices[1]).toBe('①은 틀린다. ①은 또 틀린다.')
    expect(splitExplanation('정답 ④. 오답: ①은 틀린다. ②는 아니다. ①은 또 틀린다.')).toBeNull()
  })
  it('표지 없이 문장 머리의 번호로 — 「①이 정답이다. ②는 … ③은 …」', () => {
    const t = '"A"이므로 ①이 정답이다. ②는 "B"라 해 맞지 않고, ③은 좁다. 이것도 ③ 이야기다. ④는 글에 없으며, ⑤는 반대다.'
    const sp = splitExplanation(t)!
    expect(sp.pieces.join('')).toBe(t)
    expect(sp.answer).toBe('"A"이므로 ①이 정답이다.')
    expect(sp.choices[1]).toBeUndefined()
    expect(sp.choices[2]).toBe('②는 "B"라 해 맞지 않고, ③은 좁다. 이것도 ③ 이야기다.')
    expect(sp.choices[3]).toBe(sp.choices[2])
    expect(sp.choices[4]).toBe('④는 글에 없으며, ⑤는 반대다.')
    expect(sp.choices[5]).toBe(sp.choices[4])
  })
  it('정답 번호로 시작하는 문장은 정답 까닭 쪽 · 「2번」 도 번호', () => {
    const sp = splitExplanation('정답은 ③번이다. ③은 글과 맞다. 2번은 순서가 끊긴다.')!
    expect(sp.answer).toBe('정답은 ③번이다. ③은 글과 맞다.')
    expect(sp.choices[2]).toBe('2번은 순서가 끊긴다.')
  })
  it('정답 번호를 해설에서 못 읽으면 자르지 않는다 · 문장 가운데 번호는 경계가 아니다', () => {
    expect(splitExplanation('① 이 문장은 틀렸다. ② 는 맞다.')).toBeNull()
    expect(splitExplanation('그래서 ①이 정답이고 ②와 다르다.')).toBeNull()
  })
  it('문장 안의 번호(「③과 달리」)는 조각을 나누지 않는다', () => {
    const t = '정답 ④. 오답: ①은 ③과 달리 범위가 넓다. ②는 반대다.'
    const sp = splitExplanation(t)!
    expect(sp.choices[1]).toBe('①은 ③과 달리 범위가 넓다.')
    expect(sp.choices[3]).toBeUndefined()
  })
})

describe('인용 밝히기 — 글자 일치만', () => {
  it('지문에 있는 영어 인용만', () => {
    const q = quoteRanges(EXP, IMP).map((r) => IMP.slice(...r))
    expect(q).toEqual(['praise speed', 'Depth needs time to settle'])
    expect(quoteRanges('"slowly carved" 은 없다', IMP)).toEqual([])
    expect(quoteRanges('"속도" 는 한글', IMP)).toEqual([])
  })
  it('작은따옴표 인용도 · 한 낱말도 · 낱말 경계에서만', () => {
    expect(quoteRanges("'valley'는 비유다. 'praise speed' 참고", IMP).map((r) => IMP.slice(...r))).toEqual(['praise speed', 'valley'])
    expect(quoteRanges('‘settle’ 은 가라앉다', IMP).map((r) => IMP.slice(...r))).toEqual(['settle'])
    expect(quoteRanges("'peed' 는 낱말 중간", IMP)).toEqual([])
    expect(quoteRanges("it's a 'nothing' case", IMP)).toEqual([])
  })
  it('조각: 밝힌 곳 · 밑줄 경계', () => {
    const p = piecesOf('abcdef', [[1, 3]], [2, 4])
    expect(p).toEqual([{ text: 'a', lit: false, under: false }, { text: 'b', lit: true, under: false }, { text: 'c', lit: true, under: true }, { text: 'd', lit: false, under: true }, { text: 'ef', lit: false, under: false }])
    expect(piecesOf('abc', null, null)).toEqual([{ text: 'abc', lit: true, under: false }])
  })
})

describe('틀린 뒤 차례', () => {
  it('자를 수 있으면 나란히 → 정답 까닭 → 고른 선지 → 나머지', () => {
    const r = wrongChunksOf(EXP, 4, 1)
    expect(r.chunks).toEqual(['pair', 'why', 'mine', 'others'])
    expect(r.others).toEqual([2, 3, 5])
  })
  it('못 자르면 나란히 → 한 덩어리', () => {
    expect(wrongChunksOf('정답은 ④다.', 4, 1).chunks).toEqual(['pair', 'why'])
    expect(wrongChunksOf(null, 4, 1).chunks).toEqual(['pair'])
  })
})

const item = (type: DcpItem['type'], payload: DcpChoicePayload): DcpItem => ({ id: `i-${type}`, type, paragraphIdx: 0, payload })

describe('화면', () => {
  it('풀기 전: 판단 단계가 지문 위에 · 접힌 한 줄이 아니다 · 처음엔 아무것도 흐리지 않는다', () => {
    const html = renderToStaticMarkup(<DcpPlayer items={[item('implication', imp)]} stage={lessonStage()} />)
    expect(html).toContain('data-testid="staged-guide"')
    expect(html.indexOf('staged-guide')).toBeLessThan(html.indexOf('staged-passage'))
    expect(html).toContain('판단 1')
    expect(html).not.toContain('<details')
    expect(html).not.toContain('data-dim="true"')
  })
  it('L5 강의: 넣으면 판단 단추에 lesson:route:N 과 글자 링크 · 안 넣으면 둘 다 없음', () => {
    const lec = lectureL5('implication', judgmentRoute('implication'))!
    const on = renderToStaticMarkup(<DcpPlayer items={[item('implication', imp)]} stage={lessonStage(lec)} />)
    for (const n of [1, 2, 3]) expect(on).toContain(`data-lecture-target="lesson:route:${n}"`)
    expect(on).toContain('lecture-l5')
    const off = renderToStaticMarkup(<DcpPlayer items={[item('implication', imp)]} stage={lessonStage()} />)
    expect(off).not.toContain('lesson:route:')
    expect(off).not.toContain('lecture-l5')
  })
  it('stage 를 넣지 않은 다른 화면은 그대로(단계 · 지문 교체 없음)', () => {
    const html = renderToStaticMarkup(<DcpPlayer items={[item('implication', imp)]} />)
    expect(html).not.toContain('staged-')
    expect(html).not.toContain('data-dim')
  })
  it('규칙이 없는 유형은 지금 방식', () => {
    const html = renderToStaticMarkup(<DcpPlayer items={[item('main_point', imp)]} stage={lessonStage()} />)
    expect(html).not.toContain('staged-guide')
    expect(guidedFor('main_point', [item('main_point', imp)])).toBe(false)
    expect(guidedFor('implication', [item('implication', imp)])).toBe(true)
  })
  it('틀린 뒤: 지문이 남고 첫 덩어리는 나란히 · 해설 문단 · 원인 칩은 아직', () => {
    const st = lessonStage()
    const el = st.wrong!(item('implication', imp), { result: { ok: true, correct: false, attemptId: 'a', answerKey: { answer: 4, rationale_ko: EXP } }, submitted: { choice: 1 }, causes: <p>어떤 점이 어려웠나요?</p>, next: <button type="button">다음 문항</button> })
    const html = renderToStaticMarkup(<>{el}</>)
    expect(html).toContain('data-testid="staged-passage"')
    expect(html).toContain(IMP.slice(0, 20))
    expect(html).toContain('data-chunk="pair"')
    expect(html).toContain('staged-pair-mine')
    expect(html).toContain('staged-pair-answer')
    expect(html).not.toContain('staged-why')
    expect(html).not.toContain('어떤 점이 어려웠나요?')
    expect(html).toContain('다음 — 정답의 까닭')
  })
})
