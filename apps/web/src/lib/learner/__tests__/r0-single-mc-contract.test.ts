// apps/web/src/lib/learner/__tests__/r0-single-mc-contract.test.ts
// R0 출처 결속 단일 5지선다 — 순수 계약: 결속 · 학습자 투영 · 영수증 판정.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  bindingKey,
  checkReceipt,
  isValidBinding,
  isValidChoice,
  makeBinding,
  toLearnerItem,
  UNROUTED_ADAPTER,
  type R0TaskBinding,
} from '../r0-single-mc-contract'

const RAW = {
  draftId: 'd-1', sourceId: 's-1', excerptId: 'e-1', promptVersion: 'p-1', rubricRevision: 'r-opaque-1',
  passage: 'A quiet harbour.', stemKo: '글의 요지는?', choices: ['a', 'b', 'c', 'd', 'e'],
}
const B: R0TaskBinding = { draftId: 'd-1', sourceId: 's-1', excerptId: 'e-1', promptVersion: 'p-1', rubricRevision: 'r-opaque-1', viewerContext: 'v-1', attemptId: 'at-1' }
const R = (over: object = {}) => ({ status: 'settled', ...B, chosen: 3, result: 'met', ...over })

describe('toLearnerItem — 학습자 투영', () => {
  it('정답 · 해설 · 그 밖의 키는 따라오지 않는다', () => {
    const it0 = toLearnerItem({ ...RAW, answer: 3, answerKey: 3, rationale: 'because', reviewKey: 'x' })
    expect(it0).not.toBeNull()
    expect(Object.keys(it0!).sort()).toEqual(['choices', 'draftId', 'excerptId', 'passage', 'promptVersion', 'rubricRevision', 'sourceId', 'stemKo'])
    expect(JSON.stringify(it0)).not.toMatch(/answer|rationale|because|reviewKey/)
  })
  it('선택지 5개가 아니거나 빈 값 · 빈 식별자 · 빈 지문은 null', () => {
    expect(toLearnerItem({ ...RAW, choices: ['a', 'b', 'c', 'd'] })).toBeNull()
    expect(toLearnerItem({ ...RAW, choices: ['a', 'b', 'c', 'd', ' '] })).toBeNull()
    expect(toLearnerItem({ ...RAW, rubricRevision: '' })).toBeNull()
    expect(toLearnerItem({ ...RAW, passage: '  ' })).toBeNull()
    expect(toLearnerItem(null)).toBeNull()
  })
  it('선택지 배열은 복사본이다', () => {
    const src = { ...RAW, choices: [...RAW.choices] }
    const out = toLearnerItem(src)!
    src.choices[0] = 'mutated'
    expect(out.choices[0]).toBe('a')
  })
})

describe('결속', () => {
  it('일곱 필드가 모두 비어 있지 않아야 한다', () => {
    expect(isValidBinding(B)).toBe(true)
    for (const k of Object.keys(B)) expect(isValidBinding({ ...B, [k]: '' })).toBe(false)
    expect(isValidBinding({ ...B, attemptId: 7 })).toBe(false)
  })
  it('makeBinding 은 빈 맥락 · 시도 ID 를 거부한다', () => {
    const item = toLearnerItem(RAW)!
    expect(makeBinding(item, 'v-1', 'at-1')).toEqual(B)
    expect(makeBinding(item, '', 'at-1')).toBeNull()
    expect(makeBinding(item, 'v-1', ' ')).toBeNull()
  })
  it('bindingKey 는 필드 하나만 달라도 다르고 경계가 섞이지 않는다', () => {
    expect(bindingKey(B)).not.toBe(bindingKey({ ...B, rubricRevision: 'r-opaque-2' }))
    expect(bindingKey({ ...B, draftId: 'a', sourceId: 'bc' })).not.toBe(bindingKey({ ...B, draftId: 'ab', sourceId: 'c' }))
  })
  it('isValidChoice 는 정수 1..5 만', () => {
    expect([1, 2, 3, 4, 5].every(isValidChoice)).toBe(true)
    expect([0, 6, 2.5, NaN, '3', null].some(isValidChoice)).toBe(false)
  })
  it('기본 어댑터는 연결 안 됨 · 제출 함수 없음', () => {
    expect(UNROUTED_ADAPTER.routed).toBe(false)
    expect(UNROUTED_ADAPTER.submit).toBeUndefined()
  })
})

describe('checkReceipt', () => {
  it('결속 일곱 필드 · chosen · result 가 모두 맞을 때만 결과', () => {
    expect(checkReceipt(R(), B, 3)).toEqual({ kind: 'result', result: 'met' })
    expect(checkReceipt(R({ result: 'unmet' }), B, 3)).toEqual({ kind: 'result', result: 'unmet' })
  })
  it('필드 하나라도 다르면 mismatch', () => {
    for (const k of Object.keys(B)) expect(checkReceipt(R({ [k]: 'other' }), B, 3)).toEqual({ kind: 'mismatch' })
    expect(checkReceipt(R({ chosen: 4 }), B, 3)).toEqual({ kind: 'mismatch' })
    expect(checkReceipt(R({ chosen: 9 }), B, 9)).toEqual({ kind: 'mismatch' })
    expect(checkReceipt(R({ result: 'partial' }), B, 3)).toEqual({ kind: 'mismatch' })
    expect(checkReceipt(R({ status: 'ok' }), B, 3)).toEqual({ kind: 'mismatch' })
    expect(checkReceipt('ok', B, 3)).toEqual({ kind: 'mismatch' })
  })
  it('명시적 unknown · 비어 있는 영수증은 unknown', () => {
    expect(checkReceipt({ status: 'unknown' }, B, 3)).toEqual({ kind: 'unknown' })
    expect(checkReceipt(undefined, B, 3)).toEqual({ kind: 'unknown' })
    expect(checkReceipt(null, B, 3)).toEqual({ kind: 'unknown' })
  })
  it('영수증에 섞인 정답 · 해설은 결과에 실리지 않는다', () => {
    expect(checkReceipt(R({ answer: 2, rationale: 'x' }), B, 3)).toEqual({ kind: 'result', result: 'met' })
  })
})

describe('클라이언트 번들 경계', () => {
  it('계약 · 컴포넌트가 검토 키 · 서버 모듈을 import 하지 않는다', () => {
    for (const f of ['src/lib/learner/r0-single-mc-contract.ts', 'src/components/practice/R0SingleMcTask.tsx']) {
      const src = readFileSync(resolve(__dirname, '../../../..', f), 'utf8')
      const imports = src.split('\n').filter((l) => /^\s*import|from\s+['"]/.test(l)).join('\n')
      expect(imports).not.toMatch(/review-keys|supabase|server|fetch\(|localStorage|analytics/)
      expect(src).not.toMatch(/localStorage|fetch\(|trackEvent/)
    }
  })
})
