// apps/web/src/app/kids/_data/__tests__/graduation-actions.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GRADUATION_DRAFT_RACE as set } from '@/lib/play-content/graduation-fixtures'
import type { GraduationResponses } from '@/lib/play-content/graduation'
import { memoryGraduationStore, setGraduationStoreForTests, type GraduationStore } from '../graduation-store'

const CHILD = '11111111-1111-4111-8111-111111111111'
const confirmations = vi.hoisted(() => ({ list: [] as { activityId: string }[] }))
const stairs = vi.hoisted(() => ({ value: 6 }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: async () => ({ db: {}, guardianId: 'g1' }), ownedChild: async () => undefined, UUID: /^[0-9a-f-]{36}$/ }))
vi.mock('@/lib/auth/require-admin', () => ({ getAdminUser: async () => ({ id: 'admin' }) }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('../bundle-server', () => ({ loadPlayCatalog: async () => ({ courses: [] }) }))
vi.mock('../word-memory-server', () => ({ loadPlayGrowth: async () => ({ stairs: Object.fromEntries(['listen', 'speak', 'read', 'write'].map(skill => [skill, { stair: stairs.value }])) }) }))
vi.mock('../play-motto-db', () => ({ createSupabaseOutputConfirmations: () => ({ list: async () => confirmations.list }) }))

const responses = (): GraduationResponses => ({
  listen: { independent: true, first: set.listen.questions.map(q => [q.answer]) },
  read: { independent: true, first: set.read.questions.map(q => [q.answer]) },
  speak: { confirmed: [false, false, false] },
  write: { first: set.write.sentences.map(s => [...s.pieces]) },
})

let store: GraduationStore
beforeEach(() => { store = memoryGraduationStore(); setGraduationStoreForTests(store); confirmations.list = []; stairs.value = 6 })
afterEach(() => setGraduationStoreForTests(undefined))

describe('submitPlayGraduation', () => {
  it('returns a distinct already-today result when the store rejects the same Seoul day', async () => {
    const { submitPlayGraduation } = await import('../graduation-actions')
    vi.spyOn(store, 'insert').mockResolvedValueOnce(false)
    await expect(submitPlayGraduation(CHILD, set.id, true, responses())).resolves.toEqual({ state: 'already-today' })
  })
  it('rejects responses larger than 8 KB before storing', async () => {
    const { submitPlayGraduation } = await import('../graduation-actions')
    const insert = vi.spyOn(store, 'insert')
    const big = { ...responses(), pad: 'x'.repeat(9000) } as unknown as GraduationResponses
    await expect(submitPlayGraduation(CHILD, set.id, true, big)).rejects.toThrow()
    expect(insert).not.toHaveBeenCalled()
  })
  it('saves a preview attempt and ignores guardian confirmations in preview', async () => {
    const { submitPlayGraduation } = await import('../graduation-actions')
    confirmations.list = [{ activityId: `${set.id}:speak` }]
    const result = await submitPlayGraduation(CHILD, set.id, true, responses())
    expect(result.state).toBe('saved')
    if (result.state === 'saved') expect(result.results.speak).toBe(false)
  })
  it('stays locked below stair 6 for a real attempt', async () => {
    const { loadPlayGraduation } = await import('../graduation-actions')
    stairs.value = 5
    await expect(loadPlayGraduation(CHILD)).resolves.toEqual({ state: 'locked' })
  })
})
