// apps/web/src/lib/library/vocab/__tests__/import-pending.test.ts
// 담기 부분 성공(구독 행만 남고 단어 미적재)의 새로고침 뒤 식별 — DB 변경 없이 기존 수치(구독 · 세트 단어 수 · 내 출처 행 수)로.
//   (a) 후보: 구독 중 · 단어 있음 · 출처 행 0 만. 비구독 · 빈 세트 · 출처 행 있음 · 못 셈(null · 생략)은 후보 아님
//   (b) 확인: 첫 분량 표제어 중 하나라도 보유 → imported(이미 보유한 단어라 출처 행이 0 인 성공) · 하나도 없음 → missing · 조회 실패 · 빈 세트 → unknown
//   (c) 확인기 unknown · 던짐은 pending 으로 말하지 않고 나머지 판정은 유지
//   (d) 비로그인 · 후보 없음 → 요청 0. 후보 하나당 표제어 · 보유 확인 2회. 표제어는 담기와 같은 규칙(원형 우선 · sort_order · 상한 40)
import { describe, expect, it } from 'vitest'

import {
  IMPORT_PROBE_LIMIT,
  fetchImportPendingSetIds,
  importPendingCandidates,
  probeSetImport,
  resolveImportPending,
} from '../import-pending'

type Call = { table: string; filters: Record<string, unknown>; limit?: number; order?: { col: string; nullsFirst?: boolean }; head?: boolean }

/** 최소 Supabase 대역 — 표별 응답을 정하고 호출을 기록한다. */
function fakeClient(responses: {
  shared_words?: { data: { word: string; lemma: string | null }[] | null; error: { message: string } | null }
  vocabularies?: { count: number | null; error: { message: string } | null }
}) {
  const calls: Call[] = []
  const client = {
    from(table: string) {
      const call: Call = { table, filters: {} }
      calls.push(call)
      const q = {
        select: (_cols: string, opts?: { head?: boolean }) => {
          call.head = opts?.head
          return q
        },
        eq: (k: string, v: unknown) => {
          call.filters[k] = v
          return q
        },
        in: (k: string, v: unknown) => {
          call.filters[k] = v
          return q
        },
        order: (col: string, o?: { nullsFirst?: boolean }) => {
          call.order = { col, nullsFirst: o?.nullsFirst }
          return q
        },
        limit: (n: number) => {
          call.limit = n
          return Promise.resolve(responses.shared_words ?? { data: [], error: null })
        },
        then: (resolve: (v: unknown) => void) => resolve(responses.vocabularies ?? { count: 0, error: null }),
      }
      return q
    },
  }
  return { client: client as never, calls }
}

const S = (id: string, wordCount: number, ownedCount?: number | null) => ({ id, wordCount, ownedCount })

describe('importPendingCandidates', () => {
  it('(a) 구독 중 · 단어 있음 · 출처 행 0 만 후보', () => {
    const sets = [S('sub-zero', 40, 0), S('sub-owned', 40, 12), S('sub-empty', 0, 0), S('sub-uncounted', 40, null), S('sub-omitted', 40), S('not-sub', 40, 0)]
    expect(importPendingCandidates(sets, new Set(['sub-zero', 'sub-owned', 'sub-empty', 'sub-uncounted', 'sub-omitted']))).toEqual(['sub-zero'])
  })
})

describe('resolveImportPending', () => {
  it('(c) missing 만 pending · unknown · 던짐은 제외 · 나머지 판정 유지', async () => {
    const r = await resolveImportPending(['a', 'b', 'c', 'd'], async (id) => {
      if (id === 'a') return 'missing'
      if (id === 'b') return 'imported'
      if (id === 'c') return 'unknown'
      throw new Error('network')
    })
    expect(Array.from(r)).toEqual(['a'])
  })
})

describe('probeSetImport', () => {
  it('(b) 첫 분량 표제어 중 하나라도 보유 → imported', async () => {
    const { client, calls } = fakeClient({ shared_words: { data: [{ word: 'abated', lemma: 'abate' }, { word: 'flushed', lemma: null }], error: null }, vocabularies: { count: 1, error: null } })
    expect(await probeSetImport(client, 'u1', 'set-1')).toBe('imported')
    expect(calls.map((c) => c.table)).toEqual(['shared_words', 'vocabularies'])
    // 담기와 같은 읽기: sort_order 오름차순 · null 뒤 · 상한 40 · 원형 우선 표제어
    expect(calls[0]).toMatchObject({ filters: { set_id: 'set-1' }, order: { col: 'sort_order', nullsFirst: false }, limit: IMPORT_PROBE_LIMIT })
    expect(IMPORT_PROBE_LIMIT).toBe(40)
    expect(calls[1]).toMatchObject({ head: true, filters: { user_id: 'u1', word: ['abate', 'flushed'] } })
  })

  it('(b) 하나도 없음 → missing', async () => {
    const { client } = fakeClient({ shared_words: { data: [{ word: 'abated', lemma: 'abate' }], error: null }, vocabularies: { count: 0, error: null } })
    expect(await probeSetImport(client, 'u1', 'set-1')).toBe('missing')
  })

  it('(b) 표제어 조회 실패 · 빈 세트 · 보유 확인 실패 · count null → unknown', async () => {
    expect(await probeSetImport(fakeClient({ shared_words: { data: null, error: { message: 'boom' } } }).client, 'u1', 's')).toBe('unknown')
    expect(await probeSetImport(fakeClient({ shared_words: { data: [], error: null } }).client, 'u1', 's')).toBe('unknown')
    expect(await probeSetImport(fakeClient({ shared_words: { data: [{ word: 'a', lemma: null }], error: null }, vocabularies: { count: null, error: { message: 'boom' } } }).client, 'u1', 's')).toBe('unknown')
    expect(await probeSetImport(fakeClient({ shared_words: { data: [{ word: 'a', lemma: null }], error: null }, vocabularies: { count: null, error: null } }).client, 'u1', 's')).toBe('unknown')
  })
})

describe('fetchImportPendingSetIds', () => {
  it('(d) 비로그인 → 요청 0 · 빈 집합', async () => {
    const { client, calls } = fakeClient({})
    expect((await fetchImportPendingSetIds(client, null, [S('a', 40, 0)], new Set(['a']))).size).toBe(0)
    expect(calls).toEqual([])
  })

  it('(d) 후보 없음 → 요청 0', async () => {
    const { client, calls } = fakeClient({})
    expect((await fetchImportPendingSetIds(client, 'u1', [S('a', 40, 3), S('b', 40, 0)], new Set(['a']))).size).toBe(0)
    expect(calls).toEqual([])
  })

  it('(d) 후보 1 · 미적재 → 그 세트만 · 요청 2', async () => {
    const { client, calls } = fakeClient({ shared_words: { data: [{ word: 'a', lemma: null }], error: null }, vocabularies: { count: 0, error: null } })
    const r = await fetchImportPendingSetIds(client, 'u1', [S('a', 40, 0), S('b', 40, 5)], new Set(['a', 'b']))
    expect(Array.from(r)).toEqual(['a'])
    expect(calls.length).toBe(2)
  })
})
