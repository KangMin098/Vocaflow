// apps/web/src/components/csat/theater/__tests__/task-meta-concurrency.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

const mocks = vi.hoisted(() => ({ load: vi.fn(), latest: vi.fn(), session: vi.fn() }))
// Exercise actual React refs and hook callbacks; only external I/O is doubled.
vi.mock('@/lib/csat/session/store', () => ({ loadDissectionRecord: mocks.load }))
vi.mock('@/lib/csat/learning-session', () => ({ latestSession: mocks.latest }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getSession: mocks.session } }) }))

import { useTaskMeta } from '../task-meta'

function createTask() {
  let task!: ReturnType<typeof useTaskMeta>
  function Probe() { task = useTaskMeta('M2706-19'); return null }
  renderToString(createElement(Probe))
  return task
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-05T09:00:00Z'))
  let serial = 0
  vi.stubGlobal('crypto', { randomUUID: () => `synthetic-id-${++serial}` })
  mocks.load.mockReset().mockResolvedValue({})
  mocks.latest.mockReset().mockReturnValue(null)
  mocks.session.mockReset().mockResolvedValue({ data: { session: { user: { id: 'synthetic-owner' } } } })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('same-answer metadata while prior metadata is pending', () => {
  it('shares the first mutation, timestamp and duration before the help lookup resolves', async () => {
    const load = deferred<unknown>()
    mocks.load.mockReturnValue(load.promise)
    const task = createTask()
    const first = task.meta('same answer', 3)
    vi.setSystemTime(new Date('2026-11-05T09:00:01Z'))
    const second = task.meta('same answer', 4)
    load.resolve({})
    const [a, b] = await Promise.all([first, second])
    expect(b).toEqual(a)
    expect(a).toMatchObject({ sec: 3, answeredAt: '2026-11-05T09:00:00.000Z', ownerId: 'synthetic-owner', helpLevel: 'independent' })
    expect(mocks.load).toHaveBeenCalledTimes(1)
    expect(mocks.session).toHaveBeenCalledTimes(1)
  })

  it('shares an identical answer while the account lookup is pending', async () => {
    const account = deferred<{ data: { session: { user: { id: string } } } }>()
    mocks.session.mockReturnValue(account.promise)
    const task = createTask()
    const first = task.meta('same answer', 3)
    await Promise.resolve(); await Promise.resolve()
    const second = task.meta('same answer', 9)
    account.resolve({ data: { session: { user: { id: 'synthetic-owner' } } } })
    expect(await second).toEqual(await first)
    expect(mocks.session).toHaveBeenCalledTimes(1)
  })

  it('retains the resolved retry metadata until settlement, then creates a new mutation', async () => {
    const task = createTask()
    const first = await task.meta('same answer', 3)
    expect(await task.meta('same answer', 9)).toEqual(first)
    task.settled()
    const next = await task.meta('same answer', 9)
    expect(next.clientMutationId).not.toBe(first.clientMutationId)
    expect(next.clientSessionId).toBe(first.clientSessionId)
    expect(next.sec).toBe(9)
  })

  it('does not let an old pending completion overwrite metadata after restarting', async () => {
    const oldLoad = deferred<unknown>()
    mocks.load.mockReturnValueOnce(oldLoad.promise)
    const task = createTask()
    const old = task.meta('same answer', 3)
    task.restart()
    const current = await task.meta('same answer', 9)
    oldLoad.resolve({})
    const previous = await old
    expect(previous.clientSessionId).not.toBe(current.clientSessionId)
    expect(await task.meta('same answer', 10)).toEqual(current)
  })

  it('does not replace the newer answer when an older answer resolves late', async () => {
    const oldLoad = deferred<unknown>()
    mocks.load.mockReturnValueOnce(oldLoad.promise)
    const task = createTask()
    const old = task.meta('old answer', 3)
    const current = await task.meta('new answer', 9)
    oldLoad.resolve({})
    expect((await old).clientMutationId).not.toBe(current.clientMutationId)
    expect(await task.meta('new answer', 10)).toEqual(current)
  })

  it('keeps conservative help and missing-owner values when local reads fail', async () => {
    mocks.load.mockRejectedValue(new Error('synthetic local failure'))
    mocks.session.mockRejectedValue(new Error('synthetic account failure'))
    const task = createTask()
    const [a, b] = await Promise.all([task.meta('same answer', null), task.meta('same answer', null)])
    expect(a).toEqual(b)
    expect(a).toMatchObject({ ownerId: null, helpLevel: 'viewed_first', sec: null })
  })

  it('releases a rejected lookup so an unexpected synchronous failure can be retried', async () => {
    mocks.session.mockImplementationOnce(() => { throw new Error('synthetic client failure') })
    const task = createTask()
    await expect(task.meta('same answer', 3)).rejects.toThrow('synthetic client failure')
    expect(await task.meta('same answer', 4)).toMatchObject({ ownerId: 'synthetic-owner', sec: 4 })
    expect(mocks.session).toHaveBeenCalledTimes(2)
  })
})
