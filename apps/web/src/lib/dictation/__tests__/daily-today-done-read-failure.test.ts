// apps/web/src/lib/dictation/__tests__/daily-today-done-read-failure.test.ts
// 오늘의 받아쓰기 — 「오늘 이미 받아쓴 문장」 조회가 실패하면 빈 집합으로 접지 않고 던진다(같은 문장 중복 배달 방지).
// 호출부(hub-query)가 던짐을 허브 읽기 실패로 그린다. 정상 0행 · 정상 행은 기존대로 조립에 쓴다. 대역 클라이언트 — 실제 DB 요청 0.
import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('@/lib/workspace/scoped-words', () => ({ loadInflectedForms: async () => new Map() }))

import { buildDailyDictation } from '../daily'

type Res = { data: unknown; error: { message: string } | null }

/** from(table) 체인 — 어느 메서드로 끝나든 그 표의 응답을 돌려준다. rpc 는 이름별 응답(없으면 빈 성공) */
function fake(tables: Record<string, Res>, rpcs: Record<string, Res> = {}): SupabaseClient {
  return {
    rpc: async (fn: string) => rpcs[fn] ?? { data: [], error: null },
    from: (table: string) => {
      const r = tables[table] ?? { data: [], error: null }
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'is', 'not', 'order', 'in', 'gte', 'limit']) c[m] = () => c
      c.then = (f: (x: Res) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(r).then(f, rej)
      return c
    },
  } as unknown as SupabaseClient
}

const VOCAB = { word: 'river', lemma: 'river', example_sentence: 'The river runs through the old town.', next_review_at: '2026-11-01T00:00:00Z', text_id: null }

describe('buildDailyDictation — 오늘 받아쓴 문장 조회 실패', () => {
  it('조회 오류 = 던짐(빈 집합으로 접어 중복 배달하지 않는다)', async () => {
    const client = fake({ dictation_attempts: { data: null, error: { message: 'timeout' } }, vocabularies: { data: [VOCAB], error: null } })
    await expect(buildDailyDictation(client, 'u-1')).rejects.toThrow('오늘 받아쓴 문장 조회 실패')
  })
  it('정상 0행 = 아직 안 받아씀 — 재료가 있으면 조립한다', async () => {
    const client = fake({ dictation_attempts: { data: [], error: null }, vocabularies: { data: [VOCAB], error: null } })
    const daily = await buildDailyDictation(client, 'u-1')
    expect(daily?.sentences.map((s) => s.text)).toEqual([VOCAB.example_sentence])
  })
  it('정상 행 = 오늘 받아쓴 문장은 뺀다', async () => {
    const client = fake({ dictation_attempts: { data: [{ expected: VOCAB.example_sentence }], error: null }, vocabularies: { data: [VOCAB], error: null } })
    expect(await buildDailyDictation(client, 'u-1')).toBeNull()
  })
})

describe('buildDailyDictation — 재료 조회 실패는 「재료 없음(null)」이 아니다', () => {
  const ERR = { data: null, error: { message: 'timeout' } }
  it('복습 임박(vocabularies) 조회 오류 = 던짐', async () => {
    await expect(buildDailyDictation(fake({ vocabularies: ERR }), 'u-1')).rejects.toThrow('복습 임박 문장 조회 실패')
  })
  it('복습 임박 응답이 배열이 아니어도 던짐', async () => {
    await expect(buildDailyDictation(fake({ vocabularies: { data: { odd: true }, error: null } }), 'u-1')).rejects.toThrow('복습 임박 문장 조회 실패')
  })
  it('재도전(dictation_recent_misses RPC) 오류 = 던짐', async () => {
    await expect(buildDailyDictation(fake({ vocabularies: { data: [VOCAB], error: null } }, { dictation_recent_misses: ERR }), 'u-1')).rejects.toThrow('재도전 문장 조회 실패')
  })
  it('읽던 자료(texts) 조회 오류 = 던짐', async () => {
    await expect(buildDailyDictation(fake({ vocabularies: { data: [VOCAB], error: null }, texts: ERR }), 'u-1')).rejects.toThrow('읽던 자료 조회 실패')
  })
  it('읽던 자료 본문(get_chapter_content RPC) 오류 = 던짐', async () => {
    const text = { id: 't1', title: 'Book', content: null, chapter_title: 'One', chapter_idx: 1, library_book_id: 'b1', last_opened: null }
    await expect(buildDailyDictation(fake({ vocabularies: { data: [VOCAB], error: null }, texts: { data: [text], error: null } }, { get_chapter_content: ERR }), 'u-1')).rejects.toThrow('읽던 자료 본문 조회 실패')
  })
  it('세 갈래 모두 정상 0행 = 진짜 재료 없음 → null(던지지 않는다)', async () => {
    expect(await buildDailyDictation(fake({}), 'u-1')).toBeNull()
  })
})
