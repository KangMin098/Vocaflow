// apps/web/src/lib/dictation/__tests__/attempt-dedupe.test.ts
//
// 받아쓰기 문항 적재의 중복 방지 계약 — 같은 (세션, 문항) 재전송(완주 시 재시도 · 두 탭)은 새 행이 아니다.
//   upsert 의 충돌 대상이 uniq_dictation_attempt_item(session_id, item_idx) 이고 ignoreDuplicates 여야 한다.
//   오류는 'failed' 로 돌려준다(삼켜서 'saved' 라고 하지 않는다). 대역 저장소 — 실제 인덱스는 증명하지 않는다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/scores/record-score', () => ({ recordGameScore: async () => undefined }))
vi.mock('@/lib/srs/flush-transport', async () => { const m = await import('@/lib/srs/flush-actions'); return { postFlushItems: (items: Parameters<typeof m.flushPendingSrsResults>[0]) => m.flushPendingSrsResults(items) } })
vi.mock('@/lib/srs/flush-actions', () => ({ flushPendingSrsResults: async () => ({ ok: true, persisted: 0, skipped: 0 }) }))

import { saveDictationAttempt } from '../persist'

const attempt = { sessionId: 'sess-1', itemIdx: 2, expected: 'x', userInput: 'x', accuracy: 100, hintsUsed: 0, replayCount: 0, durationMs: 1, skipped: false, wordResults: [], errorTags: [], targetWords: [], targetHits: [] }

function client(result: { error: unknown }) {
  const calls: Array<{ table: string; row: Record<string, unknown>; opts: unknown }> = []
  const c = {
    auth: { getUser: async () => ({ data: { user: { id: 'user-a' } }, error: null }) },
    from: (table: string) => ({
      upsert: async (row: Record<string, unknown>, opts: unknown) => (calls.push({ table, row, opts }), result),
      insert: () => {
        throw new Error('insert 를 쓰면 재전송이 중복 행 · 오류가 된다')
      },
    }),
  }
  return { c: c as never, calls }
}

describe('saveDictationAttempt — 중복 적재 방지', () => {
  it('(session_id, item_idx) 충돌 대상 · ignoreDuplicates 로 보낸다 — 재전송도 같은 계약', async () => {
    const { c, calls } = client({ error: null })
    expect(await saveDictationAttempt(c, { ...attempt, expectedOwner: 'user-a' })).toBe('saved')
    expect(await saveDictationAttempt(c, { ...attempt, expectedOwner: 'user-a' })).toBe('saved')
    expect(calls).toHaveLength(2)
    for (const call of calls) {
      expect(call.table).toBe('dictation_attempts')
      expect(call.opts).toEqual({ onConflict: 'session_id,item_idx', ignoreDuplicates: true })
      expect(call.row).toMatchObject({ session_id: 'sess-1', item_idx: 2, user_id: 'user-a' })
    }
  })

  it('저장소 오류는 failed — saved 라고 하지 않는다', async () => {
    const { c } = client({ error: { message: 'there is no unique or exclusion constraint' } })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await saveDictationAttempt(c, attempt)).toBe('failed')
    spy.mockRestore()
  })

  it('이 기기 전용 세션(local-)은 저장소를 부르지 않는다', async () => {
    const { c, calls } = client({ error: null })
    expect(await saveDictationAttempt(c, { ...attempt, sessionId: 'local-1' })).toBe('local')
    expect(calls).toHaveLength(0)
  })
})
