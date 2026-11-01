// apps/web/src/lib/learner/__tests__/recent-activity-query.test.ts
// T-0336 — fetchRecentActivity 서버 조회: 본인 필터 · 읽는 열 · 상한 · 기사마다 RPC 1회 · 제목 1회(공개 · 저작권 필터) ·
// 원천 접두 · 시간순 상위 5 · 일부 실패(partial)와 전체 실패(failed) 구분 · 답 키 비노출. SDK 이중(실제 Auth · DB 없음).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Result = { data: unknown; error: unknown }
interface Call { table: string; ops: [string, unknown[]][] }

const db = vi.hoisted(() => ({
  user: { id: 'user-A' } as { id: string } | null,
  tables: {} as Record<string, Result>,
  rpc: {} as Record<string, Result>,
  calls: [] as Call[],
  rpcCalls: [] as [string, unknown][],
}))

vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T>(f: T) => f }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    from(table: string) {
      const call: Call = { table, ops: [] }
      db.calls.push(call)
      const b: Record<string, unknown> = {}
      for (const op of ['select', 'eq', 'in', 'order', 'limit', 'not']) {
        b[op] = (...args: unknown[]) => {
          call.ops.push([op, args])
          return b
        }
      }
      b.then = (res: (r: Result) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(db.tables[table] ?? { data: [], error: null }).then(res, rej)
      return b
    },
    async rpc(name: string, args: { p_article_id: string }) {
      db.rpcCalls.push([name, args])
      return db.rpc[args.p_article_id] ?? { data: [], error: null }
    },
  }),
}))

import { fetchRecentActivity } from '../recent-activity-query'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const NOW = new Date('2026-11-01T09:00:00Z')
const ago = (min: number) => new Date(NOW.getTime() - min * 60_000).toISOString()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  db.user = { id: 'user-A' }
  db.calls = []
  db.rpcCalls = []
  db.rpc = {}
  db.tables = {
    learning_records: { data: [{ id: '1', module: 'flashcard', attempted_at: ago(1), is_correct: true, vocabularies: { texts: { title: 'Vocab T' } } }], error: null },
    scores: { data: [{ id: '1', module: 'wordblitz', created_at: ago(30), score: 80, texts: null }], error: null },
    csat_item_attempts: {
      data: [
        { id: '1', text_id: A, dcp_item_id: 'iA1', is_correct: true, responded_at: ago(2) },
        { id: '2', text_id: A, dcp_item_id: 'iA2', is_correct: false, responded_at: ago(3) },
        { id: '3', text_id: B, dcp_item_id: 'iB1', is_correct: true, responded_at: ago(4) },
        { id: '4', text_id: null, dcp_item_id: null, is_correct: true, responded_at: ago(5) },
      ],
      error: null,
    },
    library_articles: { data: [{ id: A, title: 'Lincoln at Gettysburg' }], error: null },
  }
  db.rpc[A] = { data: [{ id: 'iA1', type: 'x', paragraph_idx: 1, payload: { answer: 2, secret: 'KEY' } }, { id: 'iA2', payload: {} }], error: null }
  db.rpc[B] = { data: [{ id: 'iB1', payload: {} }], error: null }
})
afterEach(() => {
  vi.useRealTimers()
})

const callFor = (t: string) => db.calls.find((c) => c.table === t)!

describe('fetchRecentActivity — 기사 연습 포함', () => {
  it('본인 필터 · 읽는 열 · 5행 상한 · 기사마다 RPC 1회 · 제목 1회(공개+저작권 · 검증된 id 만)', async () => {
    await fetchRecentActivity()
    const att = callFor('csat_item_attempts')
    expect(att.ops).toEqual([
      ['select', ['id, text_id, dcp_item_id, is_correct, responded_at']],
      ['eq', ['user_id', 'user-A']],
      ['order', ['responded_at', { ascending: false }]],
      ['limit', [5]],
    ])
    expect(callFor('learning_records').ops).toContainEqual(['eq', ['user_id', 'user-A']])
    expect(callFor('scores').ops).toContainEqual(['eq', ['user_id', 'user-A']])
    expect(db.rpcCalls).toEqual([
      ['article_practice_items', { p_article_id: A }],
      ['article_practice_items', { p_article_id: B }],
    ])
    const titles = db.calls.filter((c) => c.table === 'library_articles')
    expect(titles).toHaveLength(1)
    expect(titles[0].ops).toEqual([
      ['select', ['id, title']],
      ['in', ['id', [A, B]]],
      ['eq', ['status', 'published']],
      ['eq', ['copyright_safe_in_kr', true]],
    ])
  })

  it('시간순 상위 5 · 원천 접두로 같은 id 가 겹치지 않음 · 검증+제목만 링크 · 제목 없는 B 는 일반 칸', async () => {
    const r = await fetchRecentActivity()
    expect(r.failed).toBe(false)
    expect(r.partial).toBe(false)
    expect(r.viewerId).toBe('user-A')
    expect(r.items.map((i) => [i.id, i.source, i.href, i.textTitle, i.isCorrect, i.relativeTime])).toEqual([
      ['lr:1', 'record', null, 'Vocab T', true, '1분 전'],
      ['pa:1', 'reading_practice', `/practice/article/${A}`, 'Lincoln at Gettysburg', true, '2분 전'],
      ['pa:2', 'reading_practice', `/practice/article/${A}`, 'Lincoln at Gettysburg', false, '3분 전'],
      ['pa:3', 'practice_record', null, '연습 기록', true, '4분 전'],
      ['pa:4', 'practice_record', null, '연습 기록', true, '5분 전'],
    ])
    expect(JSON.stringify(r)).not.toMatch(/KEY|payload|answer|error_cause/)
  })

  it('RPC 가 배열이 아니거나 오류 → 그 기사는 일반 칸 + partial, 다른 기록은 유지', async () => {
    db.rpc[A] = { data: { items: [{ id: 'iA1' }] }, error: null }
    db.rpc[B] = { data: null, error: { code: '500' } }
    const r = await fetchRecentActivity()
    expect(r.failed).toBe(false)
    expect(r.partial).toBe(true)
    expect(r.items.filter((i) => i.source === 'reading_practice')).toHaveLength(0)
    expect(r.items[0].id).toBe('lr:1')
    expect(db.calls.filter((c) => c.table === 'library_articles')).toHaveLength(0)
  })

  it('시도 조회 실패 → partial(기존 기록 유지 · 거짓 0 아님) / 제목 조회 실패 → partial + 링크 없음', async () => {
    db.tables.csat_item_attempts = { data: null, error: { message: 'denied' } }
    let r = await fetchRecentActivity()
    expect([r.failed, r.partial, r.items.map((i) => i.id)]).toEqual([false, true, ['lr:1', 'sc:1']])
    beforeEachReset()
    db.tables.library_articles = { data: null, error: { message: 'x' } }
    r = await fetchRecentActivity()
    expect(r.partial).toBe(true)
    expect(r.items.some((i) => i.href)).toBe(false)
  })

  it('기존 원천 실패 정책은 그대로 — 학습 기록 실패면 failed', async () => {
    db.tables.learning_records = { data: null, error: { message: 'x' } }
    const r = await fetchRecentActivity()
    expect(r.failed).toBe(true)
    expect(r.items).toEqual([])
  })

  it('비로그인은 빈 상태 · 조회 없음', async () => {
    db.user = null
    const r = await fetchRecentActivity()
    expect(r).toEqual({ items: [], failed: false, partial: false, viewerId: null })
    expect(db.calls).toHaveLength(0)
    expect(db.rpcCalls).toHaveLength(0)
  })
})

function beforeEachReset() {
  db.calls = []
  db.rpcCalls = []
  db.tables.csat_item_attempts = {
    data: [{ id: '1', text_id: A, dcp_item_id: 'iA1', is_correct: true, responded_at: ago(2) }],
    error: null,
  }
}
