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
  readPlayWordEvidence: async () => ({ evidence: [{ word: 'milk', correct: true, at: new Date('2026-12-01') }], sceneEvidence: [], words: new Map([['milk', {}], ['horse', {}]]), reviews: [], missing: 0 }),
  SCENE_CHOICE: { yes: 'scene-yes', no: 'scene-no' },
  sceneDueBooks: () => new Map([['only', 'b1']]),
}))
vi.mock('@/app/kids/_data/guide-server', () => ({ loadMetScenes: async (_c: string, wanted: Map<string, string>) => [...wanted].map(([word, bookId]) => ({ word, bookId, sound: null, images: ['a', 'b'], answer: 1 })) }))
vi.mock('@/app/kids/_data/guide-moments-store', () => ({ guideMomentsStore: () => ({ list: async () => [{ childId: 'c1', bookId: 'b', readAt: '2026-12-10T00:00:00Z', moments: { metReview: ['horse'] } }] }) }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert: async (row: Record<string, unknown>) => { inserted.push(row); return { error: null } } }) }) }))

const { submitPlayRecall, submitPlayReview } = await import('../review-actions')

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

describe('submitPlayReview — 미리 만난 낱말 첫 다시 만나기(S5)', () => {
  it('3권 이상으로 정해진 미리 만난 낱말은 증거가 없어도 받고 보기 2개로 남긴다', async () => {
    todayRows = []
    await expect(submitPlayReview('c1', 'horse', 'milk')).resolves.toEqual({ correct: false })
    expect(inserted).toEqual([expect.objectContaining({ word: 'horse', choice: 'milk', correct: false, choice_count: 2 })])
  })
  it('미리 만나기 후보가 아니고 복습 차례도 아닌 낱말은 거절한다', async () => {
    await expect(submitPlayReview('c1', 'apple', 'milk')).rejects.toThrow('지금 다시 만날 낱말이 아닙니다.')
  })
})

describe('submitPlayReview — 장면으로 다시 만나기(S5)', () => {
  it('서버가 정답 자리를 다시 계산해 scene-yes/scene-no 로 남긴다', async () => {
    await expect(submitPlayReview('c1', 'only', 'only', 1)).resolves.toEqual({ correct: true })
    await expect(submitPlayReview('c1', 'only', 'only', 0)).resolves.toEqual({ correct: false })
    expect(inserted).toEqual([expect.objectContaining({ word: 'only', choice: 'scene-yes', correct: true, choice_count: 2 }), expect.objectContaining({ word: 'only', choice: 'scene-no', correct: false })])
  })
  it('차례가 아닌 낱말·0/1 밖의 자리는 거절', async () => {
    await expect(submitPlayReview('c1', 'asked', 'asked', 1)).rejects.toThrow('지금 다시 만날 낱말이 아닙니다.')
    await expect(submitPlayReview('c1', 'only', 'only', 2)).rejects.toThrow()
    expect(inserted).toHaveLength(0)
  })
})
