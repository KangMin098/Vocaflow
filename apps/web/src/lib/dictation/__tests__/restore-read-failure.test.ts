// apps/web/src/lib/dictation/__tests__/restore-read-failure.test.ts
// T-0373 — 받아쓰기 DB 복원: 읽기 실패(세션 오류 · 시도 오류 · 예외 · 시도 결과 불량)를 확정된 부재 · 문항 없음 · 완주와 가른다.
// 대역 클라이언트 — 실제 Auth · DB 요청 0. 실패를 「못 찾음」이나 「진행 0」으로 바꾸지 않는다.
import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

import { restoreDictationSession } from '../persist'

type Res = { data: unknown; error: unknown }
const ROW = {
  id: 's-1', user_id: 'u-owner', title: 'T', source_kind: 'text', text_id: null, library_book_id: null, chapter_idx: null,
  shared_set_id: null, config: { scoring: 'smart' }, completed_at: null, started_at: '2026-11-01T00:00:00Z', total_hints: 0,
  items: [0, 1, 2, 3, 4].map((i) => ({ index: i, expectedText: `S${i}.`, targetWords: [], targetForms: {} })),
}
// T-0429 — 복원은 저장된 시도를 전부 검증한다: 0 번부터 빈칸 없이 이어진 유효한 행(정답 문장 · 정확도 · 낱말 결과 …)
const attemptsUpTo = (last: number) =>
  Array.from({ length: last + 1 }, (_, i) => ({
    session_id: 's-1', user_id: 'u-owner', item_idx: i, expected: `S${i}.`, user_input: `S${i}.`, accuracy: 100, hints_used: 0, replay_count: 1,
    skipped: false, word_results: [], error_tags: [], target_words: [], target_hits: [],
  }))

function fake(session: Res | 'throw', attempts: Res | 'throw' = { data: [], error: null }) {
  const calls: string[] = []
  const client = {
    from(table: string) {
      calls.push(table)
      const chain: Record<string, unknown> = {}
      const self = () => chain
      chain.select = self
      chain.eq = self
      chain.order = self
      chain.maybeSingle = async () => {
        if (session === 'throw') throw new Error('net')
        return session
      }
      chain.limit = async () => {
        if (attempts === 'throw') throw new Error('net')
        return attempts
      }
      return chain
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

describe('restoreDictationSession — 읽기 실패는 부재 · 진행 0 이 아니다', () => {
  it('세션 조회 오류 → unavailable(못 찾음 아님) · 시도는 묻지 않는다', async () => {
    const f = fake({ data: null, error: { message: 'timeout' } })
    expect(await restoreDictationSession(f.client, 's-1')).toEqual({ session: null, reason: 'unavailable' })
    expect(f.calls).toEqual(['dictation_sessions'])
  })

  it('시도 조회 오류 → unavailable(진행 0 으로 복원하지 않는다)', async () => {
    const r = await restoreDictationSession(fake({ data: ROW, error: null }, { data: null, error: { message: 'x' } }).client, 's-1')
    expect(r).toEqual({ session: null, reason: 'unavailable' })
  })

  it('시도 결과 null(오류 없음) → unavailable — null 은 [] 가 아니다', async () => {
    const r = await restoreDictationSession(fake({ data: ROW, error: null }, { data: null, error: null }).client, 's-1')
    expect(r).toEqual({ session: null, reason: 'unavailable' })
  })

  it('시도 행이 불량(item_idx 가 수가 아님 · 음수) → unavailable', async () => {
    for (const bad of [[{ item_idx: '2' }], [{ item_idx: -1 }], [{}], [null], { item_idx: 2 }]) {
      const r = await restoreDictationSession(fake({ data: ROW, error: null }, { data: bad, error: null }).client, 's-1')
      expect(r, JSON.stringify(bad)).toEqual({ session: null, reason: 'unavailable' })
    }
  })

  it('세션 조회 예외 · 시도 조회 예외 → unavailable', async () => {
    expect((await restoreDictationSession(fake('throw').client, 's-1')).reason).toBe('unavailable')
    expect((await restoreDictationSession(fake({ data: ROW, error: null }, 'throw').client, 's-1')).reason).toBe('unavailable')
  })
})

describe('restoreDictationSession — 확정된 결과는 그대로', () => {
  it('오류 없이 행 0 → not-found', async () => {
    expect(await restoreDictationSession(fake({ data: null, error: null }).client, 's-1')).toEqual({ session: null, reason: 'not-found' })
  })
  it('완주 → done(결과로 보낸다)', async () => {
    expect((await restoreDictationSession(fake({ data: { ...ROW, completed_at: '2026-11-01T01:00:00Z' }, error: null }).client, 's-1')).reason).toBe('done')
  })
  it('문항 없음(옛 세션) → no-items', async () => {
    expect((await restoreDictationSession(fake({ data: { ...ROW, items: null }, error: null }).client, 's-1')).reason).toBe('no-items')
  })
  it('유효한 빈 시도 [] → ok · 첫 문항(0)', async () => {
    const r = await restoreDictationSession(fake({ data: ROW, error: null }, { data: [], error: null }).client, 's-1')
    expect(r.reason).toBe('ok')
    expect(r.session?.currentIndex).toBe(0)
    expect(r.session?.owner).toBe('u-owner')
  })
  it('유효한 마지막 item_idx 2 → ok · 3번째 다음(3)', async () => {
    const r = await restoreDictationSession(fake({ data: ROW, error: null }, { data: attemptsUpTo(2), error: null }).client, 's-1')
    expect(r.reason).toBe('ok')
    expect(r.session?.currentIndex).toBe(3)
  })
  it('마지막 문항까지 푼 기록은 기존 경계 그대로(마지막 문항)', async () => {
    const r = await restoreDictationSession(fake({ data: ROW, error: null }, { data: attemptsUpTo(4), error: null }).client, 's-1')
    expect(r.session?.currentIndex).toBe(4)
    expect(r.session?.allAttempted).toBe(true)
  })
})
