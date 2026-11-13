// apps/web/src/lib/flashcard/__tests__/hub-queue-order.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/flashcard/dict-extras', () => ({ fetchDictExtras: async () => new Map(), exampleKey: (s: string) => s }))

import { composeHubQueue, fetchDueFlashcardWords, HUB_NEW_CARD_CAP } from '../hub-words'
import type { VocabRow } from '@/lib/wordvault/browse-queries'

const NOW = new Date('2026-11-13T00:00:00Z')
const row = (id: string, next: string | null): VocabRow =>
  ({ id, word: id, meaning: 'm', example_sentence: null, pronunciation: null, pos: null, cefr_level: null, difficulty: 5, stability: 3, last_review_at: null, next_review_at: next, module_history: [], review_count: 0, text_id: null, shared_set_id: null, created_at: '2026-10-01T00:00:00Z' }) as unknown as VocabRow

describe('composeHubQueue', () => {
  it('due first, then new capped, future excluded', () => {
    const due = [row('d1', '2026-11-01T00:00:00Z'), row('d2', '2026-11-12T00:00:00Z')]
    const fresh = Array.from({ length: 661 }, (_, i) => row(`n${i}`, null))
    const q = composeHubQueue(due, fresh, [row('f1', '2026-12-01T00:00:00Z')])
    expect(q.slice(0, 2).map(r => r.id)).toEqual(['d1', 'd2'])
    expect(q).toHaveLength(2 + HUB_NEW_CARD_CAP)
    expect(q.some(r => r.id === 'f1')).toBe(false)
  })
  it('due fills the session cap before any new card', () => {
    const due = Array.from({ length: 60 }, (_, i) => row(`d${i}`, '2026-11-01T00:00:00Z'))
    const q = composeHubQueue(due, [row('n', null)], [], 50, 10)
    expect(q).toHaveLength(50)
    expect(q.every(r => r.id.startsWith('d'))).toBe(true)
  })
  it('not-yet-due only when nothing else', () => {
    expect(composeHubQueue([], [], [row('f1', '2026-12-01T00:00:00Z')]).map(r => r.id)).toEqual(['f1'])
  })
})

describe('fetchDueFlashcardWords queries', () => {
  it('queries due (<= now, asc) and capped new separately; skips future when present', async () => {
    const calls: Array<{ filters: string[]; limit?: number }> = []
    const data: Record<string, VocabRow[]> = { due: [row('d1', '2026-11-01T00:00:00Z')], new: [row('n1', null)], later: [] }
    const client = {
      from: () => {
        const c = { filters: [] as string[], limit: undefined as number | undefined }
        calls.push(c)
        const kind = () => (c.filters.includes('is:next_review_at') ? 'new' : c.filters.some(f => f.startsWith('lte')) ? 'due' : 'later')
        const b: Record<string, unknown> = {
          select: () => b, eq: () => b, order: () => b,
          not: () => b,
          lte: (col: string, v: string) => { c.filters.push(`lte:${col}:${v}`); return b },
          gt: (col: string) => { c.filters.push(`gt:${col}`); return b },
          is: (col: string) => { c.filters.push(`is:${col}`); return b },
          limit: (n: number) => { c.limit = n; return Promise.resolve({ data: data[kind()], error: null }) },
        }
        return b
      },
    }
    const words = await fetchDueFlashcardWords(client as never, 'u1', NOW)
    expect(words.map(w => w.id)).toEqual(['d1', 'n1'])
    expect(calls).toHaveLength(2)
    expect(calls[0].filters).toContain(`lte:next_review_at:${NOW.toISOString()}`)
    expect(calls[1].limit).toBe(HUB_NEW_CARD_CAP)
  })
})

