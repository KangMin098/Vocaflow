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
  it('explicitly aborts a pending heartbeat on pagehide before WebKit unloads', async () => {
    let signal: AbortSignal | undefined
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, options) => new Promise((_resolve, reject) => {
      signal = options?.signal ?? undefined
      signal?.addEventListener('abort', () => reject(new DOMException('Page closing', 'AbortError')))
    }))
    root = createRoot(host)
    await act(async () => { root?.render(<KidsUsageSession childId="child" initialBudget={budget}><State /></KidsUsageSession>) })
    expect(signal?.aborted).toBe(false)
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect(signal?.aborted).toBe(true)
    expect(host.querySelector('button')?.dataset.failed).toBe('true')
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
