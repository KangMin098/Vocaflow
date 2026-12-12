// apps/web/src/components/kids/offline/storage.test.ts
import { webcrypto } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
import type { PlayOfflinePreparation } from '@/app/kids/_data/offline-types'
import { acknowledgeOfflineAttempts, appendOfflineAttempt, archiveOfflineConflict, offlineArchives, OfflineSyncConflict, assertOfflineFresh, clearOfflineSession, createOfflineSession, hasOfflineSession, pendingOfflineAttempts, replaceOfflineSession, syncOfflineSession, unlockOfflineSession, type OfflineEnvelope, type OfflineSlotStore } from './storage'
const now = new Date('2026-12-08T01:00:00Z')
const preparation: PlayOfflinePreparation = { version: 1, guardianId: 'guardian-secret', childId: 'child-secret', preparedAt: now.toISOString(), serverDate: '2026-12-08', current: { course: KIDS_COURSES[0], initialIndex: 0 }, next: null, assets: [] }
const activity = preparation.current!.course.activities[0]
const attempt = { activityId: activity.id, kind: activity.kind, assisted: false, firstCorrect: true, firstResponse: ['sun'] }
let value: OfflineEnvelope | null
let store: OfflineSlotStore
beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto); value = null
  store = { read: async () => value, compareAndSet: async (expected, next) => { if ((value?.revision ?? null) !== expected) throw new Error('CAS conflict'); value = next } }
})
afterEach(() => { vi.unstubAllGlobals() })
describe('encrypted offline single slot', () => {
  it('preserves terminal-conflict ciphertext in an archive before releasing the active slot', async () => {
    let session = await createOfflineSession(preparation, 'password-123', now, store)
    session = await appendOfflineAttempt(session, 1, attempt, now, store)
    const before = structuredClone(value), archived: OfflineEnvelope[] = []
    store.archiveAndClear = async expected => { if (value?.revision !== expected) throw new Error('CAS'); archived.push(value); value = null }
    store.archives = async () => archived
    const fetcher = vi.fn(async () => new Response('{}', { status: 409 })) as unknown as typeof fetch
    await expect(syncOfflineSession(session, now, fetcher, store)).rejects.toBeInstanceOf(OfflineSyncConflict)
    await archiveOfflineConflict(session, store)
    expect(await hasOfflineSession(store)).toBe(false); expect(await offlineArchives(store)).toEqual([before])
    const fresh = await createOfflineSession(preparation, 'different-123', now, store)
    expect(fresh.attempts).toEqual([]); expect(archived[0]).toEqual(before)
    const recoveryStore = { ...store, read: async () => archived[0] }
    expect((await unlockOfflineSession('password-123', now, recoveryStore)).attempts).toEqual([{ index: 1, attempt }])
  })
  it('persists only encrypted envelope and unlocks with a nonextractable memory key', async () => {
    expect(await hasOfflineSession(store)).toBe(false)
    let session = await createOfflineSession(preparation, 'password-123', now, store)
    session = await appendOfflineAttempt(session, 1, attempt, now, store)
    expect(Object.keys(value!).sort()).toEqual(['ciphertext', 'iv', 'revision', 'salt', 'version'])
    expect(JSON.stringify(value)).not.toMatch(/guardian-secret|child-secret|password-123|firstResponse|sun-moon/)
    expect(session.key.extractable).toBe(false)
    expect(await hasOfflineSession(store)).toBe(true)
    const unlocked = await unlockOfflineSession('password-123', now, store)
    expect(unlocked.preparation).toEqual(preparation)
    expect(unlocked.attempts).toEqual([{ index: 1, attempt }])
  })
  it('rejects wrong password and tampering without changing ciphertext', async () => {
    await createOfflineSession(preparation, 'password-123', now, store)
    const original = JSON.stringify(value)
    await expect(unlockOfflineSession('wrong-password', now, store)).rejects.toThrow()
    expect(JSON.stringify(value)).toBe(original)
    value = { ...value!, revision: 'tampered' }
    await expect(unlockOfflineSession('password-123', now, store)).rejects.toThrow()
  })
  it('requires eight characters and never replaces an existing slot silently', async () => {
    await expect(createOfflineSession(preparation, 'short', now, store)).rejects.toThrow('8자')
    await createOfflineSession(preparation, 'password-123', now, store)
    await expect(createOfflineSession(preparation, 'password-123', now, store)).rejects.toThrow('먼저')
  })
  it('preserves first response, rejects skips and keeps acknowledged raw responses', async () => {
    let session = await createOfflineSession(preparation, 'password-123', now, store)
    await expect(appendOfflineAttempt(session, 2, attempt, now, store)).rejects.toThrow('순서')
    session = await appendOfflineAttempt(session, 1, attempt, now, store)
    await expect(appendOfflineAttempt(session, 1, { ...attempt, firstResponse: ['moon'] }, now, store)).rejects.toThrow('처음')
    session = await acknowledgeOfflineAttempts(session, [1], now, store)
    expect(pendingOfflineAttempts(session)).toEqual([])
    expect(session.attempts).toEqual([{ index: 1, attempt }])
    await expect(acknowledgeOfflineAttempts(session, [2], now, store)).rejects.toThrow()
  })
  it('prevents stale tab writes even for the same response', async () => {
    const first = await createOfflineSession(preparation, 'password-123', now, store)
    const second = await unlockOfflineSession('password-123', now, store)
    await appendOfflineAttempt(first, 1, attempt, now, store)
    await expect(appendOfflineAttempt(second, 1, attempt, now, store)).rejects.toThrow('CAS')
  })
  it('refuses replacing pending data or another child/account', async () => {
    let session = await createOfflineSession(preparation, 'password-123', now, store)
    await expect(replaceOfflineSession(session, { ...preparation, childId: 'another' }, now, store)).rejects.toThrow()
    await expect(replaceOfflineSession(session, { ...preparation, guardianId: 'another' }, now, store)).rejects.toThrow()
    session = await appendOfflineAttempt(session, 1, attempt, now, store)
    await expect(replaceOfflineSession(session, preparation, now, store)).rejects.toThrow()
    session = await acknowledgeOfflineAttempts(session, [1], now, store)
    expect((await replaceOfflineSession(session, preparation, now, store)).attempts).toEqual([])
  })
  it('expires new play after 72 hours but permits unlock and synchronization of old records', async () => {
    let session = await createOfflineSession(preparation, 'password-123', now, store)
    session = await appendOfflineAttempt(session, 1, attempt, now, store)
    const later = new Date(now.getTime() + 73 * 3600000)
    expect(() => assertOfflineFresh(preparation, later)).toThrow('다시')
    await expect(appendOfflineAttempt(session, 1, attempt, later, store)).rejects.toThrow()
    session = await unlockOfflineSession('password-123', later, store)
    const fetcher = vi.fn(async () => Response.json({ acknowledged: [1], serverDate: '2026-12-11' }))
    session = await syncOfflineSession(session, later, fetcher as typeof fetch, store)
    expect(pendingOfflineAttempts(session)).toEqual([])
    expect(() => assertOfflineFresh(preparation, new Date(now.getTime() - 1))).toThrow('날짜')
  })
  it('binds sync to the encrypted identity and keeps queue on errors or malformed acknowledgements', async () => {
    let session = await createOfflineSession(preparation, 'password-123', now, store)
    session = await appendOfflineAttempt(session, 1, attempt, now, store)
    const before = JSON.stringify(value)
    for (const response of [new Response('', { status: 403 }), Response.json({ acknowledged: [], serverDate: '2026-12-08' }), Response.json({ acknowledged: [2], serverDate: '2026-12-08' })]) {
      await expect(syncOfflineSession(session, now, vi.fn(async () => response) as typeof fetch, store)).rejects.toThrow()
      expect(JSON.stringify(value)).toBe(before)
    }
    const fetcher = vi.fn(async (url: RequestInfo | URL, options?: RequestInit) => { void url; void options; return Response.json({ acknowledged: [1], serverDate: '2026-12-08' }) })
    await syncOfflineSession(session, now, fetcher as typeof fetch, store)
    expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toMatchObject({ guardianId: preparation.guardianId, childId: preparation.childId, courseId: preparation.current!.course.id })
  })
  it('requires explicit acknowledged-session clearing and rejects stale or pending removal', async () => {
    const original = await createOfflineSession(preparation, 'password-123', now, store)
    let session = await appendOfflineAttempt(original, 1, attempt, now, store)
    await expect(clearOfflineSession(original, store)).rejects.toThrow('CAS')
    await expect(clearOfflineSession(session, store)).rejects.toThrow('아직')
    session = await acknowledgeOfflineAttempts(session, [1], now, store)
    await clearOfflineSession(session, store)
    expect(await hasOfflineSession(store)).toBe(false)
  })
})
