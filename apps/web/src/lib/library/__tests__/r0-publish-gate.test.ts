// apps/web/src/lib/library/__tests__/r0-publish-gate.test.ts
// R0 VG-L3-C1-02 — 기존 학습자 노출 게이트가 부적격 콘텐츠를 막고 적격 콘텐츠를 통과시키는지 확인한다.
// 새 게이트 로직은 만들지 않는다. 쿼리 빌더 게이트는 eq/not 필터를 행 배열에 그대로 적용하는 가짜 빌더로 평가한다.
// CSAT 분석 3인 페르소나 게이트는 SQL 트리거라 r0-csat-persona-gate.pglite.test.ts 에서 본다.
import { describe, expect, it } from 'vitest'

import {
  approvalState,
  deliveryCheck,
  supplyEligible,
  toSupplyQualification,
  type Axis,
  type ReleaseApproval,
} from '@/lib/csat/map/v62/qualification'
import { applyArticleCatalogGate, applyBookCatalogGate, applyBookReadGate } from '@/lib/library/publish-gate'
import { translationHoldDecision } from '@/lib/library/translation-rights-gate'

type Row = Record<string, unknown>

/** PostgREST 의 eq / not(col,'is',null) 만 흉내 내는 최소 빌더 — 게이트가 건 필터를 행에 적용한다 */
class FakeQuery {
  constructor(readonly rows: Row[]) {}
  eq(column: string, value: unknown): FakeQuery {
    return new FakeQuery(this.rows.filter((r) => r[column] === value))
  }
  not(column: string, operator: string, value: unknown): FakeQuery {
    if (operator !== 'is' || value !== null) throw new Error(`unsupported not(${column}, ${operator})`)
    return new FakeQuery(this.rows.filter((r) => r[column] !== null && r[column] !== undefined))
  }
}

const ids = (q: FakeQuery) => q.rows.map((r) => r.id)

const ELIGIBLE_BOOK = { id: 'ok', status: 'published', copyright_safe_in_kr: true, published_at: '2026-10-01T00:00:00Z' }

describe('도서 카탈로그 게이트 applyBookCatalogGate', () => {
  it('copyright_safe_in_kr=false 도서는 막고 적격 도서는 통과시킨다', () => {
    const rows = [ELIGIBLE_BOOK, { ...ELIGIBLE_BOOK, id: 'unsafe', copyright_safe_in_kr: false }]
    expect(ids(applyBookCatalogGate(new FakeQuery(rows)))).toEqual(['ok'])
  })
  it('미발행(status≠published · published_at 없음) 원천 도서는 막는다', () => {
    const rows = [
      ELIGIBLE_BOOK,
      { ...ELIGIBLE_BOOK, id: 'ready', status: 'ready' },
      { ...ELIGIBLE_BOOK, id: 'archived', status: 'archived' },
      { ...ELIGIBLE_BOOK, id: 'no-date', published_at: null },
    ]
    expect(ids(applyBookCatalogGate(new FakeQuery(rows)))).toEqual(['ok'])
  })
})

describe('도서 열람 게이트 applyBookReadGate', () => {
  it('미발행 원천 도서의 열람을 막고 발행 도서는 연다', () => {
    const rows = [ELIGIBLE_BOOK, { ...ELIGIBLE_BOOK, id: 'ready', status: 'ready' }, { ...ELIGIBLE_BOOK, id: 'failed', status: 'failed' }]
    expect(ids(applyBookReadGate(new FakeQuery(rows)))).toEqual(['ok'])
  })
})

describe('아티클(텍스트) 카탈로그 게이트 applyArticleCatalogGate', () => {
  it('copyright_safe_in_kr=false · 미발행 텍스트는 막고 적격 텍스트는 통과시킨다', () => {
    const rows = [
      { id: 'ok', status: 'published', copyright_safe_in_kr: true },
      { id: 'unsafe', status: 'published', copyright_safe_in_kr: false },
      { id: 'queued', status: 'queued', copyright_safe_in_kr: true },
    ]
    expect(ids(applyArticleCatalogGate(new FakeQuery(rows)))).toEqual(['ok'])
  })
})

describe('번역 권리 게이트 translationHoldDecision', () => {
  const NOW = 2026
  it('translation_unverified(번역자 메타 · 사망연도 미확인)는 hold 로 막는다', () => {
    const d = translationHoldDecision({ language: 'en', translators: ['Some Translator'] }, NOW)
    expect(d).not.toBeNull()
    expect(d!.action).toBe('hold')
    expect(d!.reason).toBe('translation_rights_unverified')
    expect(d!.signals).toContain('translator_metadata')
  })
  it('원작 언어가 다르고 확인 기록이 없으면 막는다', () => {
    expect(translationHoldDecision({ language: 'en', original_language: 'ru' }, NOW)?.action).toBe('hold')
  })
  it('영어 원작(번역 신호 없음)은 통과시킨다', () => {
    expect(translationHoldDecision({ language: 'en', author: 'Jane Austen' }, NOW)).toBeNull()
  })
  it('번역자 사후 70년 경과로 검증된 번역은 통과시킨다', () => {
    expect(translationHoldDecision({ language: 'en', translators: ['Old Translator'], translator_death_year: 1900 }, NOW)).toBeNull()
  })
})

describe('창작(authored) 문항 출시 게이트 approvalState → toSupplyQualification → supplyEligible/deliveryCheck', () => {
  const PASS = Object.fromEntries((['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as Axis[]).map((k) => [k, { state: 'pass' as const }])) as Record<Axis, { state: 'pass' }>
  const appr = (over: Partial<ReleaseApproval>): ReleaseApproval => ({ id: 'a1', qualificationId: 'q1', scope: 'public', approverRole: 'admin', revoked: false, ...over })

  it('출시 승인이 없는(미출시) 문항은 모든 축이 pass 여도 공급되지 않는다', () => {
    const q = toSupplyQualification({ axes: PASS }, approvalState('q1', []))
    expect(supplyEligible(q, 'guided_practice')).toEqual({ ok: false, missing: ['rights'] })
    expect(deliveryCheck(q, 'independent_check', 'none').ok).toBe(false)
  })
  it('철회된 승인 · 다른 자격 행의 승인은 출시로 세지 않는다', () => {
    const revoked = approvalState('q1', [appr({ revoked: true })])
    const other = approvalState('q1', [appr({ qualificationId: 'q2' })])
    expect(supplyEligible(toSupplyQualification({ axes: PASS }, revoked), 'guided_practice').ok).toBe(false)
    expect(supplyEligible(toSupplyQualification({ axes: PASS }, other), 'guided_practice').ok).toBe(false)
  })
  it('public 승인만 있으면 평가 역할은 막고(assessment 승인 필요) 교수 역할은 통과시킨다', () => {
    const q = toSupplyQualification({ axes: PASS }, approvalState('q1', [appr({})]))
    expect(supplyEligible(q, 'guided_practice').ok).toBe(true)
    expect(supplyEligible(q, 'independent_check')).toEqual({ ok: false, missing: ['assessment'] })
  })
  it('public+assessment 승인이 모두 있는 출시 문항은 첫 노출 평가에 공급된다', () => {
    const q = toSupplyQualification({ axes: PASS }, approvalState('q1', [appr({}), appr({ id: 'a2', scope: 'assessment' })]))
    expect(deliveryCheck(q, 'independent_check', 'none')).toEqual({ ok: true, missing: [] })
  })
})
