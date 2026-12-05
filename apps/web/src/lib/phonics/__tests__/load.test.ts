// apps/web/src/lib/phonics/__tests__/load.test.ts
//
// 파닉스 로더 — 서버 admin 클라이언트로 읽고, 못 읽음(error)과 빈 단원을 구분한다.

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    throw new Error('no service key')
  },
}))

import { loadPhonicsTable } from '../load'

function fakeDb(result: { data: unknown; error: unknown } | Error): SupabaseClient {
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'lte', 'not', 'neq', 'filter', 'order']) q[m] = () => q
  q['range'] = () => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result))
  return { from: () => q } as unknown as SupabaseClient
}

const total = (t: { words: Record<string, unknown[]> }) => Object.values(t.words).reduce((s, w) => s + w.length, 0)

describe('loadPhonicsTable', () => {
  it('admin 클라이언트를 못 만들면 error', async () => {
    const r = await loadPhonicsTable()
    expect(r.error).toBe(true)
  })

  it('읽기 오류는 error — 빈 표(준비 중)로 접지 않는다', async () => {
    const r = await loadPhonicsTable(fakeDb({ data: null, error: { message: 'rls' } }))
    expect(r.error).toBe(true)
  })

  it('예외도 error', async () => {
    const r = await loadPhonicsTable(fakeDb(new Error('network')))
    expect(r.error).toBe(true)
  })

  it('정상 빈 결과는 error 아님', async () => {
    const r = await loadPhonicsTable(fakeDb({ data: [], error: null }))
    expect(r.error).toBe(false)
    expect(total(r.table)).toBe(0)
  })

  it('행이 있으면 단원 표를 채운다', async () => {
    const r = await loadPhonicsTable(
      fakeDb({ data: [{ word: 'cat', meaning_ko: '고양이', v_level: 1, example_en: null }], error: null }),
    )
    expect(r.error).toBe(false)
    expect(total(r.table)).toBeGreaterThan(0)
  })
})
