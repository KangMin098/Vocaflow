// apps/web/src/lib/library/__tests__/resume-target-unavailable.test.ts
// T-0408 — getResumeTarget: texts 조회 실패 · 예외는 「모름(unavailable)」이지 「미등록(null)」이 아니다. 행 0개만 null, 성공 경로는 그대로.
import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

import { getResumeTarget, isResumeUnavailable } from '../resume-queries'

type Result = { data: unknown; error: { message: string } | null }
function client(r: Result | (() => never)): SupabaseClient {
  const q = {
    select: () => q,
    eq: () => q,
    order: () => (typeof r === 'function' ? r() : Promise.resolve(r)),
  }
  return { from: () => q } as unknown as SupabaseClient
}

describe('getResumeTarget — 조회 실패를 미등록으로 접지 않는다', () => {
  it('조회 오류 → unavailable (null 아님)', async () => {
    const r = await getResumeTarget(client({ data: null, error: { message: 'network' } }), 'u1', 'b1')
    expect(r).not.toBeNull()
    expect(isResumeUnavailable(r)).toBe(true)
  })

  it('조회 예외(throw) → unavailable', async () => {
    const r = await getResumeTarget(
      client(() => {
        throw new Error('fetch failed')
      }),
      'u1',
      'b1',
    )
    expect(isResumeUnavailable(r)).toBe(true)
  })

  it('행 0개 → null(미등록) 그대로', async () => {
    expect(await getResumeTarget(client({ data: [], error: null }), 'u1', 'b1')).toBeNull()
  })

  it('성공 경로 그대로 — in_progress 가 가장 먼저', async () => {
    const rows = [
      { id: 't1', chapter_idx: 1, chapter_title: '1장', status: 'completed' },
      { id: 't5', chapter_idx: 5, chapter_title: '5장', status: 'in_progress' },
      { id: 't6', chapter_idx: 6, chapter_title: '6장', status: 'not_started' },
    ]
    const r = await getResumeTarget(client({ data: rows, error: null }), 'u1', 'b1')
    expect(isResumeUnavailable(r)).toBe(false)
    expect(r).toEqual({ textId: 't5', chapterIdx: 5, chapterTitle: '5장', status: 'in_progress' })
  })
})
