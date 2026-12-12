// apps/web/src/lib/csat/method/__tests__/ledger.test.ts
import { describe, expect, it } from 'vitest'
import { ACTIVE_LEDGER, getCriteria, parseLedger } from '../ledger'
import fixture from './fixtures/criteria-mini.json'

describe('기준 원장 참조 틀', () => {
  const ledger = parseLedger(fixture)

  it('원장을 받아 판을 적는다', () => {
    expect(ledger?.version).toBe('fixture-0')
  })

  it('유형 id 로 여섯 칸을 돌려준다', () => {
    const c = getCriteria('T-SAMPLE', ledger)
    expect(c).not.toBeNull()
    expect(c?.essence).toBe('본질 칸 고정 문장.')
    expect(c?.entry).toBe('들머리 칸 고정 문장.')
    expect(c?.method).toEqual([{ step: '걸음 하나.', group: '갈래 가', n: 3, ids: ['F#1', 'F#2'] }])
    expect(c?.conditions[0]).toMatchObject({ when: '조건 경우.', then: '조건 행동.', pct: 33.3 })
    expect(c?.lure_questions[0].ask).toBe('거르는 물음?')
    expect(c?.myths[0]).toEqual({ myth: '통념 하나', verdict: '반박', note: '고정 메모' })
    expect(c).not.toHaveProperty('weak')
  })

  it('없는 유형 · 들머리 빈 유형 · 빈 id 는 null', () => {
    expect(getCriteria('R-NONE', ledger)).toBeNull()
    expect(getCriteria('T-EMPTY', ledger)).toBeNull()
    expect(getCriteria('', ledger)).toBeNull()
    expect(getCriteria(null, ledger)).toBeNull()
  })

  it('원장을 넘기지 않으면 활성 원장(v2.2 빌드본)을 쓰고, 원장이 null 이면 null — 화면은 기존 글자를 쓴다', () => {
    expect(ACTIVE_LEDGER?.version).toBe('2.2')
    expect(getCriteria('T-SAMPLE')).toBeNull()
    expect(getCriteria('T-SAMPLE', null)).toBeNull()
  })

  it('꼴이 틀린 원장은 받지 않는다', () => {
    expect(parseLedger(null)).toBeNull()
    expect(parseLedger({ types: [] })).toBeNull()
    expect(parseLedger('x')).toBeNull()
  })
})
