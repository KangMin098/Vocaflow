// apps/web/src/app/kids/_data/__tests__/review-actions.test.ts
// 다시 떠올리기 입구(submitPlayRecall): 보인 보기 안의 오답도 「틀림」으로 남아야 기억 낱말이 맞힌 답 쪽으로 부풀지 않는다(Round 9 결함 1).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const inserted: Record<string, unknown>[] = []
let todayRows: { word: string }[] = []
let since: string | null = null
vi.mock('server-only', () => ({}))
vi.mock('@/app/kids/_data/bundle-server', () => ({ playBundlesEnabled: () => true }))
vi.mock('@/app/kids/_data/profiles', () => ({
  guardianClient: async () => ({ guardianId: 'g1', db: { from: () => {
    const query = { select: () => query, eq: () => query, gte: (_: string, at: string) => { since = at; return query }, limit: async () => ({ data: todayRows, error: null }) }
    return query
  } } }),
  ownedChild: async () => undefined,
}))
vi.mock('@/app/kids/_data/word-memory-server', () => ({
  readPlayWordEvidence: async () => ({ evidence: [{ word: 'milk', correct: true, at: new Date('2026-12-01') }], words: new Map([['milk', {}], ['horse', {}]]), reviews: [], missing: 0 }),
}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert: async (row: Record<string, unknown>) => { inserted.push(row); return { error: null } } }) }) }))

const { submitPlayRecall } = await import('../review-actions')

beforeEach(() => { inserted.length = 0; todayRows = []; since = null; vi.useRealTimers() })

describe('submitPlayRecall', () => {
  it('records a correct first answer with the shown option count', async () => {
    await expect(submitPlayRecall('c1', 'milk', 'milk', ['milk', 'apple', 'wind'])).resolves.toEqual({ correct: true })
    expect(inserted).toEqual([expect.objectContaining({ word: 'milk', choice: 'milk', correct: true, choice_count: 3 })])
  })
  it('records a wrong answer even when the chosen picture is a word the child never met', async () => {
    await expect(submitPlayRecall('c1', 'milk', 'apple', ['milk', 'apple', 'wind'])).resolves.toEqual({ correct: false })
    expect(inserted).toEqual([expect.objectContaining({ word: 'milk', choice: 'apple', correct: false })])
  })
  it('rejects a choice outside the shown options, too few/many options, or an unmet target', async () => {
    await expect(submitPlayRecall('c1', 'milk', 'apple', ['milk', 'wind'])).rejects.toThrow()
    await expect(submitPlayRecall('c1', 'milk', 'milk', ['milk'])).rejects.toThrow()
    await expect(submitPlayRecall('c1', 'milk', 'milk', ['milk', 'a', 'b', 'c', 'd'])).rejects.toThrow()
    await expect(submitPlayRecall('c1', 'apple', 'apple', ['apple', 'milk'])).rejects.toThrow()
    expect(inserted).toHaveLength(0)
  })
  it('keeps one answer per word per Korean day and starts that day at 00:00 KST', async () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-13T02:00:00Z')) // 한국 11시
    todayRows = [{ word: 'milk' }]
    await expect(submitPlayRecall('c1', 'milk', 'milk', ['milk', 'horse'])).rejects.toThrow('오늘은 이미 만났어요.')
    expect(since).toBe('2026-12-12T15:00:00.000Z')
    expect(inserted).toHaveLength(0)
  })
})
