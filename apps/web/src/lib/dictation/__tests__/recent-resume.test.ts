// apps/web/src/lib/dictation/__tests__/recent-resume.test.ts
// T-0364 — 최근 받아쓰기 행별 이어하기: 작은 투영(숫자 별칭 하나) · 원래 순서/한도 · 불리언만 전달.
// 대역 클라이언트 — 실제 Auth · DB 요청 0. 복원 호환은 기존 restoreDictationSession 을 그대로 부른다.
import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

import { canResumeRecentRow, fetchRecentDictationSessions } from '../reads'
import { restoreDictationSession } from '../persist'

const BASE = {
  title: 'T', source_kind: 'text', avg_accuracy: null, completed_items: 1, total_items: 5,
  started_at: '2026-11-01T00:00:00Z',
}

function recentClient(rows: unknown[] | null, error: unknown = null) {
  const calls: Array<[string, ...unknown[]]> = []
  const chain: Record<string, (...a: unknown[]) => unknown> = {}
  chain.select = (...a) => { calls.push(['select', ...a]); return chain }
  chain.order = (...a) => { calls.push(['order', ...a]); return chain }
  chain.limit = async (...a) => { calls.push(['limit', ...a]); return { data: rows, error } }
  const client = { from: (t: string) => { calls.push(['from', t]); return chain } }
  return { client: client as unknown as SupabaseClient, calls }
}

describe('fetchRecentDictationSessions — 이어하기 근거는 숫자 별칭 하나', () => {
  it('같은 한정 조회에 resume_item_index:items->0->index 만 더한다 · 문항 본문은 읽지 않는다', async () => {
    const f = recentClient([])
    await fetchRecentDictationSessions(f.client)
    expect(f.calls).toEqual([
      ['from', 'dictation_sessions'],
      ['select', 'id, title, source_kind, avg_accuracy, completed_items, total_items, completed_at, started_at, resume_item_index:items->0->index'],
      ['order', 'started_at', { ascending: false }],
      ['limit', 6],
    ])
    const projection = String(f.calls[1]![1])
    expect(projection.split(',').map((c) => c.trim())).not.toContain('items')
  })

  it('호출자가 준 한도는 그대로', async () => {
    const f = recentClient([])
    await fetchRecentDictationSessions(f.client, 5)
    expect(f.calls.at(-1)).toEqual(['limit', 5])
  })

  it('숫자 0 미완주만 true — null · 빈 배열(별칭 null) · 인덱스 없음 · 문자열 "0" · 0 아닌 수 · 완주는 false', async () => {
    const rows = [
      { ...BASE, id: 'ok', completed_at: null, resume_item_index: 0 },
      { ...BASE, id: 'null-items', completed_at: null, resume_item_index: null },
      { ...BASE, id: 'missing', completed_at: null },
      { ...BASE, id: 'string', completed_at: null, resume_item_index: '0' },
      { ...BASE, id: 'nonzero', completed_at: null, resume_item_index: 2 },
      { ...BASE, id: 'scalar', completed_at: null, resume_item_index: { index: 0 } },
      { ...BASE, id: 'done', completed_at: '2026-11-01T01:00:00Z', resume_item_index: 0 },
    ]
    const out = await fetchRecentDictationSessions(recentClient(rows).client)
    expect(out.map((r) => [r.id, r.canResume])).toEqual([
      ['ok', true], ['null-items', false], ['missing', false], ['string', false],
      ['nonzero', false], ['scalar', false], ['done', false],
    ])
    // 원래 순서 유지 · 원 투영(별칭) · 문항이 결과에 새지 않는다
    for (const r of out) {
      expect(Object.keys(r)).not.toContain('resume_item_index')
      expect(Object.keys(r)).not.toContain('items')
      expect(typeof r.canResume).toBe('boolean')
    }
  })

  it('조회 오류면 빈 목록(이어하기를 지어내지 않는다)', async () => {
    expect(await fetchRecentDictationSessions(recentClient(null, { message: 'x' }).client)).toEqual([])
  })

  it('canResumeRecentRow 단독 판정', () => {
    expect(canResumeRecentRow({ completed_at: null, resume_item_index: 0 })).toBe(true)
    expect(canResumeRecentRow({ completed_at: null, resume_item_index: undefined })).toBe(false)
    expect(canResumeRecentRow({ completed_at: '2026', resume_item_index: 0 })).toBe(false)
  })
})

describe('현재 형식 복원 호환 — 기존 restoreDictationSession', () => {
  function restoreClient(session: Record<string, unknown>) {
    const client = {
      from(table: string) {
        const chain: Record<string, unknown> = {}
        const self = () => chain
        chain.select = self
        chain.eq = self
        chain.order = self
        chain.maybeSingle = async () => ({ data: session, error: null })
        chain.limit = async () => ({ data: table === 'dictation_attempts' ? [] : [], error: null })
        return chain
      },
    }
    return client as unknown as SupabaseClient
  }

  it('첫 원소 index 0 인 items 는 복원된다(이어하기 링크가 막다른 화면을 만들지 않는다)', async () => {
    const r = await restoreDictationSession(
      restoreClient({ id: 's-a', user_id: 'u', title: 'A', source_kind: 'text', config: {}, completed_at: null, started_at: '2026-11-01T00:00:00Z', items: [{ index: 0, expectedText: 'a b c', targetWords: [] }] }),
      's-a',
    )
    expect(r.reason).toBe('ok')
    expect(r.session?.currentIndex).toBe(0)
  })

  it('items 가 없는 옛 세션은 복원 불가 — 그래서 이어하기를 내놓지 않는다', async () => {
    const r = await restoreDictationSession(
      restoreClient({ id: 's-d', user_id: 'u', title: 'D', source_kind: 'text', config: {}, completed_at: null, items: null }),
      's-d',
    )
    expect(r.reason).toBe('no-items')
  })
})
