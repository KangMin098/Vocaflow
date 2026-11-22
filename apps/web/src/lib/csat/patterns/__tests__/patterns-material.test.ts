// apps/web/src/lib/csat/patterns/__tests__/patterns-material.test.ts
import { describe, expect, it } from 'vitest'

import { usableMaterial } from '../patterns-server'

const raw = {
  'a#1': { analysis_version: 4, answer: 5, evidence: [2], wrong: { 1: 'scope' } },
  'a#2': { analysis_version: 4, answer: 3, evidence: [1], wrong: { 1: 'agent' } },
  'a#3': { analysis_version: 5, answer: 2, evidence: [4], wrong: {} },
}

describe('usableMaterial', () => {
  it('판본 일치 · 보류 아님 · 재료 있는 문항만 · 정답 빼고', () => {
    const versions = new Map<string, number | null>([['a#1', 4], ['a#2', 4], ['a#3', 4], ['zz#1', 4]])
    const m = usableMaterial(versions, new Set(['a#2']), raw)
    expect([...m.keys()]).toEqual(['a#1'])
    expect(m.get('a#1')).toEqual({ evidence: [2], wrong: { 1: 'scope' } })
    expect('answer' in (m.get('a#1') as object)).toBe(false)
  })
  it('판본 없음(null)이면 쓰지 않는다', () => {
    expect(usableMaterial(new Map([['a#1', null]]), new Set(), raw).size).toBe(0)
  })
})
