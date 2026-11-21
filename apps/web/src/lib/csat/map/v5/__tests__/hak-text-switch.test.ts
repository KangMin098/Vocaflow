// apps/web/src/lib/csat/map/v5/__tests__/hak-text-switch.test.ts
// 스위치 둘로 쪼개기 — CSAT_GOAL_KICE3_ONLY(고1 · 고2 기준) · CSAT_HAK_TEXT(학평 원문 노출 · "0" 일 때만 닫힘).
//   조합 3가지에서 무엇이 열리고 닫히나 · 아무것도 두지 않은 기본값은 지금과 같다(기준 · 링크 · 골격 모두 열림).
import fs from 'node:fs'
import path from 'node:path'

import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { HAK_TEXT_ENV, hakItemLinksOpen, hakTextOff, kice3Only } from '../engine'

vi.mock('server-only', () => ({}))
const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, rel), 'utf8')

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

const state = (env: Record<string, string | undefined>) => ({ basisOpen: !kice3Only(env), hakLinks: hakItemLinksOpen(env), hakSkeleton: !hakTextOff(env) })

describe('스위치 조합', () => {
  it('이름 · "0" 일 때만 원문이 닫힌다', () => {
    expect(HAK_TEXT_ENV).toBe('CSAT_HAK_TEXT')
    expect(hakTextOff({})).toBe(false)
    expect(hakTextOff({ CSAT_HAK_TEXT: '1' })).toBe(false)
    expect(hakTextOff({ CSAT_HAK_TEXT: '' })).toBe(false)
    expect(hakTextOff({ CSAT_HAK_TEXT: '0' })).toBe(true)
  })
  it('기본값(둘 다 없음) = 지금 그대로 · 기준 · 학평 링크 · 학평 골격 모두 열림', () => {
    expect(state({})).toEqual({ basisOpen: true, hakLinks: true, hakSkeleton: true })
  })
  it('① KICE3_ONLY=1 — 기준 · 학평 링크 닫힘(지금처럼) · 골격은 CSAT_HAK_TEXT 만 본다', () => {
    expect(state({ CSAT_GOAL_KICE3_ONLY: '1' })).toEqual({ basisOpen: false, hakLinks: false, hakSkeleton: true })
    expect(state({ CSAT_GOAL_KICE3_ONLY: '1', CSAT_HAK_TEXT: '1' })).toEqual({ basisOpen: false, hakLinks: false, hakSkeleton: true })
    expect(state({ CSAT_GOAL_KICE3_ONLY: '1', CSAT_HAK_TEXT: '0' })).toEqual({ basisOpen: false, hakLinks: false, hakSkeleton: false })
  })
  it('② KICE3_ONLY 꺼짐 + 원문 닫힘(CSAT_HAK_TEXT=0) = A 안 · 기준 열림 · 링크 · 골격 닫힘', () => {
    expect(state({ CSAT_HAK_TEXT: '0' })).toEqual({ basisOpen: true, hakLinks: false, hakSkeleton: false })
  })
  it('③ KICE3_ONLY 꺼짐 + CSAT_HAK_TEXT=1 = B 안 · 모두 열림', () => {
    expect(state({ CSAT_HAK_TEXT: '1' })).toEqual({ basisOpen: true, hakLinks: true, hakSkeleton: true })
  })
})

describe('학평 골격 캐시 — 원문 닫힘이면 DB 를 읽지 않는다', () => {
  it('CSAT_HAK_TEXT=0 이면 prime 이 학습자 DB 를 부르지 않고 학평 골격이 없다', async () => {
    vi.stubEnv('CSAT_HAK_TEXT', '0')
    const noDb = new Proxy({}, { get() { throw new Error('DB 를 부르면 안 된다') } }) as unknown as SupabaseClient
    const { primeLearnerHakpyeongSkeletons } = await import('../../../skeleton')
    await expect(primeLearnerHakpyeongSkeletons(noDb)).resolves.toBeUndefined()
  })
  it('꺼져 있지 않으면 DB 를 읽으러 간다(지금 그대로)', async () => {
    vi.stubEnv('CSAT_HAK_TEXT', '')
    let called = false
    const db = new Proxy({}, { get() { called = true; throw new Error('읽기 시도') } }) as unknown as SupabaseClient
    const { primeLearnerHakpyeongSkeletons } = await import('../../../skeleton')
    await primeLearnerHakpyeongSkeletons(db).catch(() => undefined)
    expect(called).toBe(true)
  })
})

describe('소스 — 로더는 링크에 hakItemLinksOpen, 기준에는 kice3Only 를 쓴다', () => {
  it('load.ts', () => {
    const load = read('../load.ts')
    expect(load).toContain("!hakItemLinksOpen() && isHakExam(examId) ? wrongItemsOf(record, () => false, () => 'hak_closed')")
    expect(load).toContain('const basis = kice3Only() ? limitToKice3(basis0) : basis0')
  })
})
