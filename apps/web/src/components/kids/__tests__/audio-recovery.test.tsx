// apps/web/src/components/kids/__tests__/audio-recovery.test.tsx
// @vitest-environment happy-dom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioRecovery } from '../AudioRecovery'

const mocks = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
beforeEach(() => { vi.clearAllMocks() })

let root: Root | null = null, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
function render(onRetry: () => Promise<void>) { host = document.createElement('div'); document.body.append(host); root = createRoot(host); act(() => root!.render(<StrictMode><AudioRecovery onRetry={onRetry} /></StrictMode>)) }
function button() { return host.querySelector('button')! }
afterEach(() => { act(() => root?.unmount()); root = null; host?.remove(); vi.restoreAllMocks() })

describe('Audio recovery', () => {
  it('renders one alert with the accessible picture-button instruction and no automatic retry', () => {
    const retry = vi.fn().mockResolvedValue(undefined); render(retry)
    expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1)
    expect(host.querySelector('.kids-sr')?.textContent).toBe('소리를 다시 들어요. 귀와 동그란 화살표 단추를 눌러요.')
    expect(button().getAttribute('aria-label')).toBe('소리 다시 재생')
    expect(button().type).toBe('button'); expect(button().disabled).toBe(false)
    expect(host.querySelectorAll('svg')).toHaveLength(2); expect(retry).not.toHaveBeenCalled()
    expect(mocks.track).not.toHaveBeenCalled()
  })
  it('locks batched taps until the actual retry promise settles', async () => {
    let resolve!: () => void
    const retry = vi.fn(() => new Promise<void>(yes => { resolve = yes })); render(retry)
    act(() => { button().click(); button().click() })
    expect(retry).toHaveBeenCalledOnce(); expect(button().disabled).toBe(true); expect(button().getAttribute('aria-busy')).toBe('true')
    expect(mocks.track).toHaveBeenCalledOnce()
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'listen', activity: 'none' } })
    await act(async () => resolve())
    expect(button().disabled).toBe(false); expect(button().getAttribute('aria-busy')).toBe('false')
  })
  it('allows another explicit retry after rejection without inventing success', async () => {
    const retry = vi.fn().mockRejectedValueOnce(new Error('blocked')).mockResolvedValue(undefined); render(retry)
    await act(async () => button().click())
    expect(button().disabled).toBe(false); expect(host.querySelector('[role="alert"]')).not.toBeNull()
    await act(async () => button().click())
    expect(retry).toHaveBeenCalledTimes(2)
  })
  it.each(['resolve', 'reject'])('safely settles %s after the recovery UI unmounts', async outcome => {
    let resolve!: () => void, reject!: (error: Error) => void
    const retry = vi.fn(() => new Promise<void>((yes, no) => { resolve = yes; reject = no })); render(retry)
    act(() => button().click()); act(() => root!.unmount()); root = null
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await act(async () => { if (outcome === 'resolve') resolve(); else reject(new Error('left screen')) })
    expect(error).not.toHaveBeenCalled(); expect(host.childElementCount).toBe(0)
  })
})
