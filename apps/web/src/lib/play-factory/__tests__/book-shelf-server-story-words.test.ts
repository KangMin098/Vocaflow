// apps/web/src/lib/play-factory/__tests__/book-shelf-server-story-words.test.ts
// loadStoryWords — 사전 조회 실패를 삼키지 않는다(console.error) · 실패 조각은 빈 채로 더 엄격하게.
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('테스트는 가짜 client 를 넘긴다') } }))

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStoryWords } from '../book-shelf-server'

function fakeClient(result: { data: unknown; error: { message: string } | null }): SupabaseClient {
  const q = { select: () => q, in: async () => result }
  return { from: () => q } as unknown as SupabaseClient
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('loadStoryWords', () => {
  it('통과한 낱말(굴절 원형)을 돌려준다', async () => {
    const words = await loadStoryWords(['Two coconuts fall.'], fakeClient({ data: [{ word: 'coconut' }], error: null }))
    expect(words).toContain('coconuts')
  })

  it('조회 오류는 기록하고 빈 목록(엄격)으로 둔다', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const words = await loadStoryWords(['Two coconuts fall.'], fakeClient({ data: null, error: { message: 'boom' } }))
    expect(words).toEqual([])
    expect(err).toHaveBeenCalledTimes(1)
    expect(String(err.mock.calls[0]![0])).toContain('boom')
  })
})
