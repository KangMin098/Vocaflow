// apps/web/src/lib/csat/judgment/__tests__/pilot.test.ts
// U02-ORDER-PILOT-01 — 판단 도구 범위 판정: 'first' 유형은 전체, 그 밖은 파일럿 한 문항 · 고정 판본만.
import { describe, expect, it } from 'vitest'

import { FIRST_JUDGMENT_TYPES, JUDGMENT_PILOTS, judgmentBindingInScope, judgmentToolInScope } from '../pilot'

const P = JUDGMENT_PILOTS[0]
const V = { unitsVersion: P.unitsVersion, unitsHash: P.unitsHash, analysisVersion: P.analysisVersion }

describe('judgmentToolInScope', () => {
  it('R-IRRELEVANT 는 어느 문항이든(기존 first)', () => {
    expect(judgmentToolInScope('R-IRRELEVANT', 'X#1')).toBe(true)
  })
  it('R-ORDER 는 파일럿 문항만', () => {
    expect(judgmentToolInScope('R-ORDER', 'H2609G2#36')).toBe(true)
    expect(judgmentToolInScope('R-ORDER', 'H2609G2#37')).toBe(false)
    expect(judgmentToolInScope('R-ORDER', '2014A#36')).toBe(false)
  })
  it('파일럿 id 라도 다른 유형 · 빈 값은 아니다', () => {
    expect(judgmentToolInScope('R-SUMMARY', 'H2609G2#36')).toBe(false)
    expect(judgmentToolInScope(null, 'H2609G2#36')).toBe(false)
    expect(judgmentToolInScope('R-ORDER', '')).toBe(false)
  })
  it('R-ORDER 는 전역 first 집합에 없다', () => {
    expect(FIRST_JUDGMENT_TYPES.has('R-ORDER')).toBe(false)
    expect([...FIRST_JUDGMENT_TYPES]).toEqual(['R-IRRELEVANT'])
    expect(JUDGMENT_PILOTS.map((p) => `${p.itemId}|${p.typeId}`)).toEqual(['H2609G2#36|R-ORDER', 'H1906G1#40|R-SUMMARY'])
  })
})

// U02-SUMMARY-EXACT-PILOT-20261101 — R-SUMMARY 는 H1906G1#40 한 문항 · 고정 판본만. 공용 pilot.ts 에는 정답 · 정답 해시 · 분석이 없다
describe('R-SUMMARY 파일럿 H1906G1#40', () => {
  const S = JUDGMENT_PILOTS.find((p) => p.typeId === 'R-SUMMARY')!
  const SV = { unitsVersion: S.unitsVersion, unitsHash: S.unitsHash, analysisVersion: S.analysisVersion }
  const item = (o: Partial<typeof SV> = {}, id = S.itemId, typeId = S.typeId) => ({ id, typeId, version: { ...SV, ...o } })
  it('고정 판본 값', () => {
    expect(S).toEqual({
      itemId: 'H1906G1#40',
      typeId: 'R-SUMMARY',
      inputHash: 'f7f84aa0c19cc09743b9a4f9e96caf3ef6e67b14562d114c5fd324cc4307f391',
      unitsVersion: 3,
      unitsHash: 'b327bacbc55987542a4d54f4079b2450bc87f20f6667944a2b51a995d9ef8c72',
      analysisVersion: 3,
    })
    expect(JSON.stringify(JUDGMENT_PILOTS)).not.toMatch(/answer|28fcf8f3|reveal|analysis"/i)
  })
  it('범위: 이 문항 · 이 유형만, 다른 R-SUMMARY 문항 · 다른 유형은 닫힘 · first 집합 불변', () => {
    expect(judgmentToolInScope('R-SUMMARY', 'H1906G1#40')).toBe(true)
    expect(judgmentToolInScope('R-SUMMARY', 'H1906G1#41')).toBe(false)
    expect(judgmentToolInScope('R-ORDER', 'H1906G1#40')).toBe(false)
    expect(judgmentToolInScope('R-SUMMARY', 'H2609G2#36')).toBe(false)
    expect([...FIRST_JUDGMENT_TYPES]).toEqual(['R-IRRELEVANT'])
  })
  it('판본 반례: 원문 해시 · units 판본 · units 해시 · 분석 판본 · 문항 · 유형 각각', () => {
    expect(judgmentBindingInScope(item(), S.inputHash)).toBe(true)
    expect(judgmentBindingInScope(item(), 'e'.repeat(64))).toBe(false)
    expect(judgmentBindingInScope(item({ unitsVersion: 4 }), null)).toBe(false)
    expect(judgmentBindingInScope(item({ unitsHash: 'f'.repeat(64) }), null)).toBe(false)
    expect(judgmentBindingInScope(item({ analysisVersion: 4 }), null)).toBe(false)
    expect(judgmentBindingInScope(item({}, 'H1906G1#41'), null)).toBe(false)
    expect(judgmentBindingInScope(item({}, S.itemId, 'R-ORDER'), null)).toBe(false)
  })
})

describe('judgmentBindingInScope', () => {
  const item = (o: Partial<typeof V> = {}, id = P.itemId, typeId = P.typeId) => ({ id, typeId, version: { ...V, ...o } })
  it('고정 판본 · 원문 해시 일치 → 참', () => {
    expect(judgmentBindingInScope(item(), P.inputHash)).toBe(true)
    expect(judgmentBindingInScope(item(), null)).toBe(true)
  })
  it('원문 해시 · units 판본 · units 해시 · 분석 판본 하나라도 다르면 거짓', () => {
    expect(judgmentBindingInScope(item(), 'e'.repeat(64))).toBe(false)
    expect(judgmentBindingInScope(item({ unitsVersion: 2 }), null)).toBe(false)
    expect(judgmentBindingInScope(item({ unitsHash: 'f'.repeat(64) }), null)).toBe(false)
    expect(judgmentBindingInScope(item({ analysisVersion: 2 }), null)).toBe(false)
  })
  it('파일럿 밖 R-ORDER 는 판본이 같아도 거짓 · R-IRRELEVANT 는 기존 결속만(참)', () => {
    expect(judgmentBindingInScope(item({}, 'H2609G2#37'), null)).toBe(false)
    expect(judgmentBindingInScope({ id: 'X#1', typeId: 'R-IRRELEVANT', version: { unitsVersion: 9, unitsHash: 'z', analysisVersion: 9 } }, 'q')).toBe(true)
  })
})
