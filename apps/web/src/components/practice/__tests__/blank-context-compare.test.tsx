// apps/web/src/components/practice/__tests__/blank-context-compare.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { DcpChoicePayload, DcpGradeOk, DcpGradeResult, DcpItem } from '@/lib/learner/dcp'

import { BlankContextCompare, blankContextFor } from '../BlankContextCompare'

const PASSAGE = 'Before  ____ after.\nThe same excerpt stays here.'
const choices = ['skip meals', 'wait outside', 'serve food', 'paint walls', 'take calls']
const item = (patch: Partial<DcpChoicePayload> = {}): DcpItem => ({ id: 'blank-a', type: 'blank', paragraphIdx: 0, payload: { passage: PASSAGE, choices, stemKo: '빈칸에 알맞은 표현은?', underline: null, summarySentence: null, ...patch } })
const right: DcpGradeOk = { ok: true, correct: true, attemptId: 'receipt-a', answerKey: null }
const wrong: DcpGradeOk = { ok: true, correct: false, attemptId: 'receipt-b', answerKey: { answer: 3 } }

describe('blankContextFor — 같은 성공 결과의 엄격한 문맥 재구성', () => {
  it('정답 + nullkey는 제출한 표현 하나만 쓰고 원문을 바꾸지 않는다', () => {
    const source = item()
    const original = structuredClone(source)
    expect(blankContextFor(source, right, { choice: 3 })).toEqual({ prefix: 'Before  ', suffix: ' after.\nThe same excerpt stays here.', choices, submittedNumber: 3, submittedPhrase: 'serve food', registeredNumber: null, registeredPhrase: null })
    expect(source).toEqual(original)
  })
  it('정답이면 다른 키가 있어도 다른 정답 표현을 추론하지 않는다', () => {
    const r = blankContextFor(item(), { ...right, answerKey: { answer: 5 } }, { choice: 3 })
    expect(r?.registeredPhrase).toBeNull()
    expect(r?.submittedPhrase).toBe('serve food')
  })
  it('오답이면 같은 빈칸의 앞뒤를 그대로 두고 제출 표현과 등록 표현을 구분한다', () => {
    const r = blankContextFor(item(), wrong, { choice: 1 })
    expect(r).toMatchObject({ prefix: 'Before  ', suffix: ' after.\nThe same excerpt stays here.', submittedNumber: 1, submittedPhrase: 'skip meals', registeredNumber: 3, registeredPhrase: 'serve food' })
  })
  it('표현의 공백과 HTML처럼 보이는 원문도 글자 그대로 보존한다', () => {
    const raw = '<b>Before</b> ____ & after.'
    const rawChoices = [...choices]
    rawChoices[2] = ' <img src=x> '
    const r = blankContextFor(item({ passage: raw, choices: rawChoices }), right, { choice: 3 })
    expect(r).toMatchObject({ prefix: '<b>Before</b> ', submittedPhrase: ' <img src=x> ', suffix: ' & after.' })
  })
  it.each([
    ['문자열', '3'], ['없음', undefined], ['null', null], ['0', 0], ['6', 6], ['소수', 2.5], ['NaN', Number.NaN], ['무한', Infinity], ['배열', [3]], ['불리언', true],
  ])('제출 %s는 정수 선택으로 바꾸지 않는다', (_name, choice) => {
    expect(blankContextFor(item(), right, { choice })).toBeNull()
  })
  it.each([
    ['없음', undefined], ['문자열', '3'], ['null', null], ['0', 0], ['6', 6], ['소수', 2.5], ['NaN', Number.NaN], ['같은 번호', 1],
  ])('오답의 등록 키 %s는 선택적 비교 대신 기존 피드백으로 남긴다', (_name, answer) => {
    expect(blankContextFor(item(), { ...wrong, answerKey: { answer } }, { choice: 1 })).toBeNull()
  })
  it('오답인데 키가 없으면 비교를 만들지 않는다', () => {
    expect(blankContextFor(item(), { ...wrong, answerKey: null }, { choice: 1 })).toBeNull()
  })
  it.each([
    ['빈 본문', ''], ['공백 본문', '  '], ['표시 없음', 'No marker here.'], ['3개', 'Before ___ after.'], ['5개', 'Before _____ after.'], ['두 빈칸', '____ before ____'], ['다른 밑줄도 있음', 'other_word ____'],
  ])('본문 %s는 빈칸 한 곳으로 해석하지 않는다', (_name, passage) => {
    expect(blankContextFor(item({ passage }), right, { choice: 3 })).toBeNull()
  })
  it.each([
    ['4개', ['a', 'b', 'c', 'd']], ['6개', ['a', 'b', 'c', 'd', 'e', 'f']], ['빈 표현', ['a', '', 'c', 'd', 'e']], ['공백 표현', ['a', '  ', 'c', 'd', 'e']], ['문자열 아님', ['a', 2, 'c', 'd', 'e']], ['배열 아님', null],
  ])('선택지 %s는 비교하지 않는다', (_name, badChoices) => {
    // 서버/호출부의 잘못된 런타임 모양을 고의로 넣는 경계 테스트다.
    const bad = { ...item(), payload: { ...item().payload, choices: badChoices } } as DcpItem
    expect(blankContextFor(bad, right, { choice: 3 })).toBeNull()
  })
  it.each(['title', 'topic', 'content_match', 'order'] as const)('%s는 빈칸 상호작용을 받지 않는다', (type) => {
    expect(blankContextFor({ ...item(), type }, right, { choice: 3 })).toBeNull()
  })
  it('실패 영수증 · null 제출 · 잘못된 payload는 안전하게 생략한다', () => {
    expect(blankContextFor(item(), { ok: false, error: 'unavailable' }, { choice: 3 })).toBeNull()
    expect(blankContextFor(item(), right, null)).toBeNull()
    for (const payload of [null, 'bad', [], {}]) {
      expect(blankContextFor({ ...item(), payload } as DcpItem, right, { choice: 3 })).toBeNull()
    }
  })
})

describe('BlankContextCompare — 기본은 접힌 채이며 새 판정이나 정답을 만들지 않는다', () => {
  const render = (result: DcpGradeResult, choice = 3) => renderToStaticMarkup(<BlankContextCompare item={item()} result={result} submitted={{ choice }} />)
  it('정답 + nullkey는 선택적 기본 버튼만 보인다', () => {
    const html = render(right)
    expect(html).toContain('data-testid="blank-context-toggle"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:ring-2')
    expect(html).not.toContain('data-testid="blank-context-panel"')
    expect(html).not.toContain('serve food')
    expect(html).not.toContain('등록된 정답 표현')
  })
  it('잘못된 오답 키 · 실패는 새 상호작용을 만들지 않는다', () => {
    expect(render({ ...wrong, answerKey: { answer: '3' } }, 1)).toBe('')
    expect(render({ ok: false, error: 'unavailable' })).toBe('')
  })
})
