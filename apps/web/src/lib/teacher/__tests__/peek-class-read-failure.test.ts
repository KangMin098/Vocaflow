// apps/web/src/lib/teacher/__tests__/peek-class-read-failure.test.ts
// T-0444 — peekClassByCode: RPC 조회 실패를 「없는 코드(null)」와 구별해 'unavailable' 로 돌려준다.
//   대역: 서버 Supabase 클라이언트의 rpc. 실제 Auth/DB 없음.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ result: { data: null as unknown, error: null as unknown }, calls: [] as unknown[][] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ rpc: async (fn: string, args: unknown) => { h.calls.push([fn, args]); return h.result } }),
}))
vi.mock('@/lib/analytics/funnel', () => ({ recordFunnel: async () => {} }))

import { peekClassByCode } from '@/lib/teacher/class-actions'

beforeEach(() => { h.result = { data: null, error: null }; h.calls = []; vi.spyOn(console, 'error').mockImplementation(() => {}) })

describe('peekClassByCode', () => {
  it('RPC 오류 → unavailable (없는 코드와 구별)', async () => {
    h.result = { data: null, error: { message: 'controlled timeout' } }
    expect(await peekClassByCode('abc234')).toBe('unavailable')
    expect(h.calls).toEqual([['peek_class_by_code', { p_code: 'ABC234' }]])
  })
  it('행 없음 → null', async () => {
    h.result = { data: [], error: null }
    expect(await peekClassByCode('ABC234')).toBeNull()
  })
  it('짧은 코드 → null, RPC 호출 0회', async () => {
    expect(await peekClassByCode('ab')).toBeNull()
    expect(h.calls).toEqual([])
  })
  it('정상 행 → 이름 · 인원', async () => {
    h.result = { data: [{ class_name: '3학년 2반', member_count: 12 }], error: null }
    expect(await peekClassByCode('ABC234')).toEqual({ name: '3학년 2반', memberCount: 12 })
  })
})
