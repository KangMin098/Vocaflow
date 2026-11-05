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

  it.each([true, false])('단어를 추출한 읽던 장을 건너뛰거나 완료로 오인하지 않는다 — 다음 미시작 장 %s', async (hasNext) => {
    const rows = [
      { id: 't1', chapter_idx: 1, chapter_title: '1장', status: 'completed' },
      { id: 't2', chapter_idx: 2, chapter_title: '2장', status: 'extracted' },
      ...(hasNext ? [{ id: 't3', chapter_idx: 3, chapter_title: '3장', status: 'not_started' }] : []),
    ]
    expect(await getResumeTarget(client({ data: rows, error: null }), 'u1', 'b1')).toEqual({
      textId: 't2', chapterIdx: 2, chapterTitle: '2장', status: 'in_progress',
    })
  })

  it.each([
    ['extracted', 'in_progress'],
    ['in_progress', 'extracted'],
  ])('진행 중과 추출 완료가 섞이면 낮은 장 번호를 우선한다 — %s / %s', async (firstStatus, laterStatus) => {
    const rows = [
      { id: 't2', chapter_idx: 2, chapter_title: '2장', status: firstStatus },
      { id: 't5', chapter_idx: 5, chapter_title: '5장', status: laterStatus },
    ]
    expect(await getResumeTarget(client({ data: rows, error: null }), 'u1', 'b1')).toEqual({
      textId: 't2', chapterIdx: 2, chapterTitle: '2장', status: 'in_progress',
    })
  })

  it.each(['not_started', 'completed'] as const)('시작한 장이 없으면 기존 %s 첫 장을 유지한다', async (status) => {
    const rows = [
      { id: 't1', chapter_idx: 1, chapter_title: '1장', status },
      { id: 't2', chapter_idx: 2, chapter_title: '2장', status },
    ]
    expect(await getResumeTarget(client({ data: rows, error: null }), 'u1', 'b1')).toEqual({
      textId: 't1', chapterIdx: 1, chapterTitle: '1장', status,
    })
  })
})
