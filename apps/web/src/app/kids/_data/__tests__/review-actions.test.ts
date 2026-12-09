// apps/web/src/app/kids/_data/__tests__/review-actions.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ insert: vi.fn(), today: [] as unknown[], enabled: true, evidence: [] as { word: string; correct: boolean; at: Date }[], words: new Map<string, unknown>() }))
vi.mock('server-only', () => ({}))
vi.mock('../bundle-server', () => ({ playBundlesEnabled: () => m.enabled }))
vi.mock('../profiles', () => ({
  ownedChild: vi.fn(async () => undefined),
  guardianClient: async () => ({ guardianId: 'g1', db: { from: () => { const q = { select: () => q, eq: () => q, gte: () => q, limit: async () => ({ data: m.today, error: null }) }; return q } } }),
}))
vi.mock('../word-memory-server', () => ({ readPlayWordEvidence: async () => ({ evidence: m.evidence, words: m.words }) }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert: m.insert }) }) }))

import { submitPlayReview } from '../review-actions'

const longAgo = new Date(Date.now() - 90 * 86400000)
beforeEach(() => {
  m.insert.mockReset().mockResolvedValue({ error: null }); m.today = []; m.enabled = true
  m.evidence = [{ word: 'moon', correct: false, at: longAgo }, { word: 'sun', correct: true, at: new Date() }]
  m.words = new Map([['moon', {}], ['sun', {}], ['star', {}]])
})

describe('submitPlayReview', () => {
  it('judges correctness on the server and records the first choice', async () => {
    await expect(submitPlayReview('c1', 'moon', 'star')).resolves.toEqual({ correct: false })
    expect(m.insert).toHaveBeenCalledWith({ child_id: 'c1', guardian_id: 'g1', word: 'moon', choice: 'star', correct: false, choice_count: 2 })
  })
  it('rejects a word that is not due now', async () => {
    await expect(submitPlayReview('c1', 'sun', 'sun')).rejects.toThrow()
    expect(m.insert).not.toHaveBeenCalled()
  })
  it('rejects a choice the child never met and malformed input', async () => {
    await expect(submitPlayReview('c1', 'moon', 'dragon')).rejects.toThrow()
    await expect(submitPlayReview('c1', 'moon', '<b>')).rejects.toThrow()
    expect(m.insert).not.toHaveBeenCalled()
  })
  it('records one answer per word per day and stays off behind the flag', async () => {
    m.today = [{ id: 1 }]
    await expect(submitPlayReview('c1', 'moon', 'moon')).rejects.toThrow()
    m.today = []; m.enabled = false
    await expect(submitPlayReview('c1', 'moon', 'moon')).rejects.toThrow()
    expect(m.insert).not.toHaveBeenCalled()
  })
})
