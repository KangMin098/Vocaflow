// apps/web/src/lib/csat/map/v5/__tests__/kice3-only.test.ts
// 「고3 · 수능 기준만으로 먼저 연다」(S41) — 서버 환경 변수 CSAT_GOAL_KICE3_ONLY=1 일 때만. 기본 꺼짐.
//   켜면: 기준은 늘 kice3 · 고1 · 고2 기준 고르기 · 목표를 서버가 받지 않는다 · 고1 · 고2 학력평가 회차를 목록에서 뺀다 · 학력평가 문항 화면 링크를 내지 않는다
import fs from 'node:fs'
import path from 'node:path'

import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { limitToKice3 } from '../basis'
import type { LearnerRecord } from '../cells'
import { KICE3_ONLY_ENV, kice3Only } from '../engine'
import { wrongItemsOf } from '../input-only'

vi.mock('server-only', () => ({}))
const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, rel), 'utf8')
const UUID = '0e8b1c62-5d0a-4b6f-9a51-2b9c1f0d7e44'
const noDb = new Proxy({}, { get() { throw new Error('DB 를 부르면 안 된다') } }) as unknown as SupabaseClient

afterEach(() => { vi.unstubAllEnvs() })

describe('스위치', () => {
  it('기본 꺼짐 · 정확히 "1" 일 때만 켜진다', () => {
    expect(KICE3_ONLY_ENV).toBe('CSAT_GOAL_KICE3_ONLY')
    expect(kice3Only({})).toBe(false)
    expect(kice3Only({ CSAT_GOAL_KICE3_ONLY: '0' })).toBe(false)
    expect(kice3Only({ CSAT_GOAL_KICE3_ONLY: 'true' })).toBe(false)
    expect(kice3Only({ CSAT_GOAL_KICE3_ONLY: '1' })).toBe(true)
  })
})

describe('기준 좁히기', () => {
  it('고른 기준이 고1 · 고2 여도 지금 기준은 kice3 · 제안 · 지난 기준에서 고1 · 고2 가 빠진다', () => {
    expect(limitToKice3({ current: 'g1', chosen: true, suggested: 'g2', past: ['kice3', 'g2'] })).toEqual({ current: 'kice3', chosen: false, suggested: null, past: [] })
    expect(limitToKice3({ current: 'kice3', chosen: true, suggested: 'kice3', past: ['g1'] })).toEqual({ current: 'kice3', chosen: true, suggested: 'kice3', past: [] })
    expect(limitToKice3({ current: null, chosen: false, suggested: null, past: [] })).toEqual({ current: 'kice3', chosen: false, suggested: null, past: [] })
  })
  it('학력평가 문항은 링크 없이 hak_closed 로 남는다(틀린 문항 수는 그대로)', () => {
    const rec: LearnerRecord = { id: 'x', kind: 'exam', takenAt: '2026-10-01T00:00:00Z', enteredAt: '2026-10-01T00:00:00Z', marksAsked: true, items: [
      { itemId: 'H2610G3#20', task: 'R3', level: 2, correct: false, mark: 'none', seenBefore: false },
      { itemId: 'H2610G3#21', task: 'R3', level: 2, correct: true, mark: 'none', seenBefore: false },
    ] }
    expect(wrongItemsOf(rec, () => false, () => 'hak_closed')).toEqual([expect.objectContaining({ itemId: 'H2610G3#20', hasItemPage: false, noPage: 'hak_closed' })])
  })
})

describe('서버 — 켜면 고1 · 고2 기준을 받지 않는다(DB 를 부르기 전에 멈춘다)', () => {
  it('기준 고르기 · 고1 · 고2 목표', async () => {
    vi.stubEnv('CSAT_GOAL_KICE3_ONLY', '1')
    const { chooseBasis, saveBasisGoal } = await import('../server')
    await expect(chooseBasis(noDb, 'u', { clientKey: UUID, basis: 'g1' })).rejects.toThrow('지금은 고3 · 수능 기준만 열려 있어요')
    await expect(chooseBasis(noDb, 'u', { clientKey: UUID, basis: 'g2' })).rejects.toThrow('지금은 고3 · 수능 기준만 열려 있어요')
    await expect(saveBasisGoal(noDb, 'u', { clientKey: UUID, basis: 'g1', targetGrade: 2, date: '2027-03-01', weeklyMinutes: 300 }, '2026-11-18')).rejects.toThrow('지금은 고3 · 수능 기준만 열려 있어요')
  })
  it('꺼져 있으면 고1 기준 고르기가 DB 까지 간다(지금 그대로)', async () => {
    vi.stubEnv('CSAT_GOAL_KICE3_ONLY', '')
    const { chooseBasis } = await import('../server')
    await expect(chooseBasis(noDb, 'u', { clientKey: UUID, basis: 'g1' })).rejects.toThrow('DB 를 부르면 안 된다')
  })
})

describe('소스 — 로더 · 페이지가 스위치를 읽는다', () => {
  it('로더: 기준을 좁히고 학력평가 문항 링크를 막는다 · 페이지: 고1 · 고2 학력평가 회차를 빼고 화면에 넘긴다', () => {
    const load = read('../load.ts'), page = read('../../../../../app/(app)/csat/goal/page.tsx')
    expect(load).toContain('const basis = kice3Only() ? limitToKice3(basis0) : basis0')
    expect(load).toContain("if (kice3Only()) return 'kice3'")
    expect(load).toContain("!hakItemLinksOpen() && isHakExam(examId) ? wrongItemsOf(record, () => false, () => 'hak_closed')")
    expect(page).toContain(".filter((e) => !kice3Only() || (e.kind !== 'hak_g1' && e.kind !== 'hak_g2'))")
    expect(page).toContain('kice3Only={kice3Only()}')
  })
})
