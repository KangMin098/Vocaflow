// apps/web/src/lib/track/__tests__/csat-count.test.ts
//
// 기출 문항 수 — admin 클라이언트로 head count, 못 읽으면 null(「집계 준비 중」)이지 0 이 아니다.

import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/curriculum/my-position', () => ({ loadMyPosition: vi.fn() }))

import { countCsatItems } from '../load'
import { countState } from '../purposes'

function fakeDb(res: { count: number | null; error: unknown }, seen: unknown[] = []): SupabaseClient {
  return {
    from: (t: string) => ({
      select: (cols: string, opts: unknown) => {
        seen.push(t, cols, opts)
        return Promise.resolve(res)
      },
    }),
  } as unknown as SupabaseClient
}

describe('countCsatItems', () => {
  it('head count 만 요청하고 수를 돌려준다', async () => {
    const seen: unknown[] = []
    expect(await countCsatItems(() => fakeDb({ count: 1292, error: null }, seen))).toBe(1292)
    expect(seen).toEqual(['csat_items', 'id', { count: 'exact', head: true }])
  })

  it('오류는 null → 「모름」', async () => {
    const n = await countCsatItems(() => fakeDb({ count: null, error: { message: 'denied' } }))
    expect(n).toBeNull()
    expect(countState(n).kind).toBe('unknown')
  })

  it('클라이언트 생성 실패도 null', async () => {
    expect(
      await countCsatItems(() => {
        throw new Error('no key')
      }),
    ).toBeNull()
  })
})
