// apps/web/src/lib/csat/__tests__/cover-art-model.test.ts
import { describe, expect, it } from 'vitest'

import {
  checkFacts,
  countStates,
  coverNeedsScrim,
  isMissingTable,
  judgeCoverCell,
  volumeTargetKey,
  workerAlive,
  type CoverAppliedRow,
  type CoverOrderRow,
} from '../cover-art-model'

const order = (p: Partial<CoverOrderRow>): CoverOrderRow => ({
  id: 'o1',
  target_kind: 'textbook_volume',
  target_key: 'kite-grammar:1',
  brief_hash: 'h1',
  grammar_version: 'g',
  status: 'queued',
  hold_reason: null,
  attempts: 0,
  consecutive_failures: 0,
  last_error: null,
  created_at: '2026-12-05T10:00:00Z',
  updated_at: '2026-12-05T10:00:00Z',
  ...p,
})
const applied = (provisional: boolean): CoverAppliedRow => ({
  id: 'a1',
  target_kind: 'textbook_volume',
  target_key: 'kite-grammar:1',
  candidate_id: 'c1',
  provisional,
  applied_at: '2026-12-05T11:00:00Z',
})

describe('judgeCoverCell', () => {
  it('주문도 적용도 없으면 없음', () => expect(judgeCoverCell([], null)).toBe('none'))
  it('대기 · 그리는 중 · 검사 중', () => {
    expect(judgeCoverCell([order({ status: 'queued' })], null)).toBe('queued')
    expect(judgeCoverCell([order({ status: 'drawing' })], null)).toBe('drawing')
    expect(judgeCoverCell([order({ status: 'checking' })], null)).toBe('drawing')
  })
  it('후보만 있으면 고르기 대기, 임시가 붙으면 적용됨(임시)', () => {
    expect(judgeCoverCell([order({ status: 'awaiting_pick' })], null)).toBe('awaiting_pick')
    expect(judgeCoverCell([order({ status: 'awaiting_pick' })], applied(true))).toBe('applied_provisional')
  })
  it('사람이 고르면 확정', () => expect(judgeCoverCell([order({ status: 'applied' })], applied(false))).toBe('applied'))
  it('새 브리프로 다시 그리는 중이면 적용돼 있어도 그리는 중을 보인다', () => {
    const os = [order({ status: 'applied' }), order({ id: 'o2', status: 'drawing', brief_hash: 'h2', updated_at: '2026-12-05T12:00:00Z' })]
    expect(judgeCoverCell(os, applied(false))).toBe('drawing')
  })
  it('보류 · 탈락', () => {
    expect(judgeCoverCell([order({ status: 'held', hold_reason: '개정 결정 필요' })], null)).toBe('held')
    expect(judgeCoverCell([order({ status: 'rejected' })], null)).toBe('rejected')
  })
})

describe('보조 판정', () => {
  it('대상 키', () => expect(volumeTargetKey('kite-grammar', 3)).toBe('kite-grammar:3'))
  it('상태 수는 0 인 상태도 싣는다', () => {
    const c = countStates(['none', 'none', 'held'])
    expect(c.none).toBe(2)
    expect(c.held).toBe(1)
    expect(c.applied).toBe(0)
  })
  it('일꾼 박동 3분', () => {
    const now = Date.parse('2026-12-05T12:00:00Z')
    expect(workerAlive('2026-12-05T11:58:30Z', now)).toBe(true)
    expect(workerAlive('2026-12-05T11:50:00Z', now)).toBe(false)
    expect(workerAlive('garbage', now)).toBe(false)
  })
  it('검사 결과 — 수치와 사유를 뽑는다', () => {
    const f = checkFacts({ contrast: 4.81, text: { pass: false, value: 2, reason: '글자 2개' }, reasons: ['색 이탈'] })
    expect(f.metrics).toContainEqual(['contrast', '4.81'])
    expect(f.metrics).toContainEqual(['text', '탈락 · 2'])
    expect(f.reasons).toEqual(['text: 글자 2개', '색 이탈'])
  })
  it('표 없음 오류를 알아본다 — 0 으로 뭉개지 않게', () => {
    expect(isMissingTable({ code: '42P01' })).toBe(true)
    expect(isMissingTable({ code: 'PGRST205', message: "Could not find the table 'public.cover_art_orders'" })).toBe(true)
    expect(isMissingTable({ code: '23505', message: 'duplicate key' })).toBe(false)
    expect(isMissingTable(null)).toBe(false)
  })
})

describe('coverNeedsScrim — 표지 합성이 읽는 판 깔기 값', () => {
  it('일꾼이 위에 남긴 값이 정본, 없으면 대비 검사 안쪽 값, 모르면 false', () => {
    expect(coverNeedsScrim({ needsScrim: true, checks: { contrast: { needsScrim: false } } })).toBe(true)
    expect(coverNeedsScrim({ passed: true, checks: { contrast: { needsScrim: true } } })).toBe(true)
    expect(coverNeedsScrim({ passed: true, checks: {} })).toBe(false)
    expect(coverNeedsScrim(null)).toBe(false)
  })
})
