// apps/web/src/app/kids/_data/__tests__/server-record-rpc.test.ts
// 승인 ③: 서버 함수 호출 모양 · 함수 없음(PGRST202·42883)만 'missing' · 다른 오류는 그대로 실패.
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { missingServerFunction, recordBookReadByServer, recordUnitCheckByServer } from '../server-record-rpc'

const writer = (result: { data?: unknown; error?: { code?: string } | null }) => {
  const rpc = vi.fn(async () => ({ data: result.data ?? null, error: result.error ?? null }))
  return { rpc, client: { rpc } as never }
}

describe('server-record-rpc', () => {
  it('함수 없음만 missing 으로 본다', () => {
    expect(missingServerFunction({ code: 'PGRST202' })).toBe(true)
    expect(missingServerFunction({ code: '42883' })).toBe(true)
    for (const code of ['42501', 'P0001', '23505', undefined]) expect(missingServerFunction({ code })).toBe(false)
  })
  it('읽기 기록: 인자를 그대로 넘기고(적합도는 0~1 네 자리) 결과로 saved·skipped', async () => {
    const { rpc, client } = writer({ data: 'id-1' })
    await expect(recordBookReadByServer(client, { guardianId: 'g', childId: 'c', bookId: 'b', way: 'together', source: 'today', responses: [{ index: 0, choice: 'x', correct: true } as never], pageSeconds: [2.5], coverage: 1.23456 })).resolves.toBe('saved')
    expect(rpc).toHaveBeenCalledWith('play_record_book_read', { p_guardian: 'g', p_child: 'c', p_book_id: 'b', p_way: 'together', p_source: 'today', p_responses: [{ index: 0, choice: 'x' }], p_page_seconds: [2.5], p_coverage: 1 })
    await expect(recordBookReadByServer(writer({ data: null }).client, { guardianId: 'g', childId: 'c', bookId: 'b', way: 'listen', source: 'listen-only', responses: [] })).resolves.toBe('skipped')
  })
  it('읽기 기록: 함수 없음은 missing, 거절은 오류', async () => {
    await expect(recordBookReadByServer(writer({ error: { code: 'PGRST202' } }).client, { guardianId: 'g', childId: 'c', bookId: 'b', way: 'aloud', source: 'today', responses: [] })).resolves.toBe('missing')
    await expect(recordBookReadByServer(writer({ error: { code: 'P0001' } }).client, { guardianId: 'g', childId: 'c', bookId: 'b', way: 'aloud', source: 'today', responses: [] })).rejects.toThrow('Book read not saved')
  })
  it('들머리 확인: 인자 모양 · missing · 거절', async () => {
    const { rpc, client } = writer({ data: 'u' })
    await expect(recordUnitCheckByServer(client, { guardianId: 'g', childId: 'c', unitId: 'u3', answers: [{}], firstCorrect: 3 })).resolves.toBe('saved')
    expect(rpc).toHaveBeenCalledWith('play_record_unit_check', { p_guardian: 'g', p_child: 'c', p_unit_id: 'u3', p_answers: [{}], p_first_correct: 3 })
    await expect(recordUnitCheckByServer(writer({ error: { code: '42883' } }).client, { guardianId: 'g', childId: 'c', unitId: 'u3', answers: [], firstCorrect: 0 })).resolves.toBe('missing')
    await expect(recordUnitCheckByServer(writer({ error: { code: 'P0001' } }).client, { guardianId: 'g', childId: 'c', unitId: 'u3', answers: [], firstCorrect: 0 })).rejects.toThrow()
  })
})
