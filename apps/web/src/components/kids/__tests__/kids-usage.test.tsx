// apps/web/src/components/kids/__tests__/kids-usage.test.tsx
// @vitest-environment happy-dom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { kidsUsageActive, KIDS_USAGE_HEARTBEAT_MS, KidsUsageProvider, KidsUsageSession, useKidsUsage } from '../KidsUsage'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root | null = null
const host = document.createElement('div')
document.body.append(host)
afterEach(() => { act(() => root?.unmount()); root = null; host.innerHTML = ''; vi.useRealTimers(); vi.restoreAllMocks() })
const budget = { limitMinutes: 30 as const, usedSeconds: 0, remainingSeconds: 1800, limitReached: false, mayStartCourse: true, mayContinueCourse: true, mayStartFreeActivity: true }
function State() { const value = useKidsUsage(); return <button aria-label="pause" onClick={() => value.pause(true)} data-failed={value.failed} data-seconds={value.budget?.usedSeconds} /> }
async function flush() { await act(async () => { await Promise.resolve(); await Promise.resolve() }) }

describe('foreground Kids use estimation', () => {
  it('keeps the transport usable when React replays effects in development', async () => {
    vi.useFakeTimers()
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const payload = JSON.parse(String(options?.body)) as { operation: string; sessionId: string }
      return new Response(JSON.stringify(payload.operation === 'begin' ? { sessionId: payload.sessionId, nextSequence: 1 } : budget), { status: 200 })
    })
    root = createRoot(host)
    await act(async () => { root?.render(<StrictMode><KidsUsageSession childId="child" initialBudget={budget}><State /></KidsUsageSession></StrictMode>) })
    await flush()
    await act(async () => { await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(fetch.mock.calls.every(([, options]) => !options?.signal?.aborted)).toBe(true)
    expect(host.querySelector('button')?.dataset.failed).toBe('false')
    expect(fetch.mock.calls.some(([, options]) => JSON.parse(String(options?.body)).operation === 'tick')).toBe(true)
  })
  it('finishes only the pending bounded receipt at pagehide and retries the same sequence on return', async () => {
    vi.useFakeTimers()
    let release!: (response: Response) => void
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => new Promise<Response>(yes => { release = yes })).mockResolvedValue(new Response(JSON.stringify(budget)))
    root = createRoot(host)
    await act(async () => { root?.render(<KidsUsageSession childId="child" initialBudget={budget}><State /></KidsUsageSession>) })
    expect(fetch.mock.calls[0][1]?.keepalive).toBe(true)
    expect(fetch.mock.calls[0][1]?.signal).toBeUndefined()
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    const original = JSON.parse(String(fetch.mock.calls[0][1]?.body))
    await act(async () => release(new Response(JSON.stringify({ sessionId: original.sessionId, nextSequence: 1 }))))
    expect(fetch).toHaveBeenCalledOnce()
    expect(host.querySelector('button')?.dataset.failed).toBe('false')
    await act(async () => { window.dispatchEvent(new Event('pageshow')); await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(JSON.parse(String(fetch.mock.calls[1][1]?.body))).toEqual({ childId: 'child', operation: 'tick', sessionId: original.sessionId, sequence: 1, active: false })
    expect(host.querySelector('button')?.dataset.failed).toBe('false')
  })
  it('does not count a pagehide/pageshow gap without a visibilitychange event', async () => {
    vi.useFakeTimers()
    expect(document.visibilityState).toBe('visible')
    const begin = vi.fn().mockResolvedValue({ sessionId: 'session', nextSequence: 1 }), record = vi.fn().mockResolvedValue(budget)
    root = createRoot(host)
    await act(async () => { root?.render(<KidsUsageProvider initialBudget={budget} begin={begin} record={record}><State /></KidsUsageProvider>) })
    await flush()
    await act(async () => { await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(record.mock.calls[1]).toEqual(['session', 2, true])
    await act(async () => { window.dispatchEvent(new Event('pagehide')); await vi.advanceTimersByTimeAsync(10_000) })
    expect(record).toHaveBeenCalledTimes(2)
    await act(async () => { window.dispatchEvent(new Event('pageshow')); await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(record.mock.calls[2]).toEqual(['session', 3, false])
    await act(async () => { await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(record.mock.calls[3]).toEqual(['session', 4, true])
  })
  it('excludes background, guardian, idle and negative clock intervals', () => {
    expect(kidsUsageActive(true, false, 100, 60_100)).toBe(true)
    for (const args of [[false, false, 100, 100], [true, true, 100, 100], [true, false, 100, 60_101], [true, false, 100, 99]] as const) expect(kidsUsageActive(args[0], args[1], args[2], args[3])).toBe(false)
  })
  it('retries an identical failed receipt before advancing the sequence', async () => {
    vi.useFakeTimers()
    const begin = vi.fn().mockResolvedValue({ sessionId: 'session', nextSequence: 1 })
    const record = vi.fn().mockRejectedValueOnce(new Error('response lost')).mockResolvedValue({ ...budget, usedSeconds: 15 })
    root = createRoot(host)
    await act(async () => { root?.render(<KidsUsageProvider initialBudget={budget} begin={begin} record={record}><State /></KidsUsageProvider>) })
    await flush()
    expect(host.querySelector('button')?.dataset.failed).toBe('true')
    await act(async () => { await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(record.mock.calls[1]).toEqual(record.mock.calls[0])
    expect(host.querySelector('button')?.dataset.seconds).toBe('15')
    await act(async () => { host.querySelector('button')?.click(); await vi.advanceTimersByTimeAsync(KIDS_USAGE_HEARTBEAT_MS) })
    expect(record.mock.calls[2]).toEqual(['session', 2, false])
    expect(begin).toHaveBeenCalledTimes(1)
  })
  it('stops submitting heartbeats after unmount', async () => {
    vi.useFakeTimers()
    const begin = vi.fn().mockResolvedValue({ sessionId: 'session', nextSequence: 1 }), record = vi.fn().mockResolvedValue(budget)
    root = createRoot(host)
    await act(async () => { root?.render(<KidsUsageProvider initialBudget={budget} begin={begin} record={record}><State /></KidsUsageProvider>) })
    await flush()
    act(() => root?.unmount()); root = null
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
    expect(record).toHaveBeenCalledTimes(1)
  })
})
