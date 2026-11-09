// apps/web/src/lib/articles/__tests__/start-learning-read-failure.test.ts
// A texts lookup failure must not be mistaken for absence, even with partial data.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  existing: { data: null as null | { id: string }, error: null as null | { message: string } },
  clientCalls: 0,
  articleReads: 0,
  inserts: [] as Array<Record<string, unknown>>,
  subscriptions: 0,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    state.clientCalls++
    return {
      auth: { getUser: async () => ({ data: { user: { id: 'memory-user' } }, error: null }) },
      from: (table: string) => {
        if (table === 'texts') {
          return {
            // 마커 조회는 가장 오래된 행 하나(order → limit) — 결과 모양은 행 배열이다(article-text-duplicates.test.ts)
            select: () => ({
              eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: state.existing.data ? [state.existing.data] : state.existing.error ? null : [], error: state.existing.error }) }) }) }),
            }),
            insert: (row: Record<string, unknown>) => {
              state.inserts.push(row)
              return { select: () => ({ single: async () => ({ data: { id: 'new-text' }, error: null }) }) }
            },
          }
        }
        if (table === 'library_articles') {
          state.articleReads++
          return {
            select: () => ({ eq: () => ({ maybeSingle: async () => ({
              data: {
                title: 'A reviewed article',
                author: null,
                content: 'A reviewed body.',
                cefr_level: 'B1',
                status: 'published',
                copyright_safe_in_kr: true,
              },
              error: null,
            }) }) }),
          }
        }
        throw new Error(`unexpected table ${table}`)
      },
      rpc: async (name: string) => {
        if (name !== 'subscribe_article_word_set') throw new Error(`unexpected RPC ${name}`)
        state.subscriptions++
        return { error: null }
      },
    }
  },
}))

import { startArticleLearning } from '../start-learning'

beforeEach(() => {
  state.existing = { data: null, error: null }
  state.clientCalls = 0
  state.articleReads = 0
  state.inserts.length = 0
  state.subscriptions = 0
})

describe('startArticleLearning existing-text lookup', () => {
  it.each([
    ['no data', { data: null, error: { message: 'READ_FAILED' } }],
    ['partial data', { data: { id: 'partial-existing' }, error: { message: 'READ_FAILED' } }],
  ])('stops on a read error with %s and performs no follow-up work', async (_label, existing) => {
    state.existing = existing

    const result = await startArticleLearning('article-1')

    expect(result.ok).toBe(false)
    expect(state.clientCalls).toBe(1)
    expect(state.articleReads).toBe(0)
    expect(state.inserts).toEqual([])
    expect(state.subscriptions).toBe(0)
  })

  it('creates a text when the lookup succeeds and finds no existing row', async () => {
    const result = await startArticleLearning('article-1')

    expect(result).toEqual({ ok: true, textId: 'new-text' })
    expect(state.articleReads).toBe(1)
    expect(state.inserts).toHaveLength(1)
    expect(state.subscriptions).toBe(1)
  })

  it('reuses an existing text when the lookup succeeds', async () => {
    state.existing = { data: { id: 'existing-text' }, error: null }

    const result = await startArticleLearning('article-1')

    expect(result).toEqual({ ok: true, textId: 'existing-text' })
    expect(state.articleReads).toBe(0)
    expect(state.inserts).toEqual([])
    expect(state.subscriptions).toBe(1)
  })
})
