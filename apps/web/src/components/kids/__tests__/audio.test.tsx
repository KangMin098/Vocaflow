// apps/web/src/components/kids/__tests__/audio.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useKidsAudio } from '../useKidsAudio'

function deferred() { let resolve!: () => void, reject!: (error: Error) => void; const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
class FakeAudio {
  static instances: FakeAudio[] = []
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  currentTime = 0
  ontimeupdate: (() => void) | null = null
  result = deferred()
  play = vi.fn(() => this.result.promise)
  pause = vi.fn()
  constructor(readonly src: string) { FakeAudio.instances.push(this) }
}
let root: Root | null, host: HTMLDivElement, api: ReturnType<typeof useKidsAudio>, visible: DocumentVisibilityState
function Harness() { api = useKidsAudio(30_000); return <output data-active={api.activeSrc ?? ''} data-playing={api.playing} data-failed={api.failed} /> }
async function mount(strict = false) { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(strict ? <React.StrictMode><Harness /></React.StrictMode> : <Harness />)) }
async function start(src: string) { let result!: Promise<void>; await act(async () => { result = api.play(src) }); return { audio: FakeAudio.instances.at(-1)!, result } }
beforeEach(() => { FakeAudio.instances = []; visible = 'visible'; vi.stubGlobal('Audio', FakeAudio); vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; host?.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('Kids audio lifecycle', () => {
  it('fails a stalled start once and ignores its late completion after retry', async () => {
    vi.useFakeTimers()
    await mount()
    const end = vi.fn()
    await act(async () => { void api.play('/slow.wav', { onEnd: end }) })
    const slow = FakeAudio.instances[0]
    const late = slow.onended!
    await act(async () => { vi.advanceTimersByTime(30_000) })
    expect(end.mock.calls).toEqual([[false]])
    expect(slow.pause).toHaveBeenCalledOnce()
    await act(async () => { void api.play('/slow.wav', { onEnd: end }); slow.result.resolve(); late() })
    expect(end.mock.calls).toEqual([[false]])
    const retry = FakeAudio.instances[1]
    await act(async () => { retry.result.resolve(); await retry.result.promise; retry.onended?.() })
    expect(end.mock.calls).toEqual([[false], [true]])
    expect(vi.getTimerCount()).toBe(0)
  })
  it('waits through long narration and deliberate pauses but detects frozen playback', async () => {
    vi.useFakeTimers()
    await mount()
    const end = vi.fn()
    await act(async () => { void api.play('/long.wav', { onEnd: end }) })
    const clip = FakeAudio.instances[0]
    await act(async () => { clip.result.resolve(); await clip.result.promise })
    await act(async () => {
      for (let i = 1; i <= 4; i++) {
        vi.advanceTimersByTime(20_000)
        clip.currentTime = i * 20
        clip.ontimeupdate?.()
      }
      await api.togglePause()
    })
    await act(async () => { clip.currentTime = 10; clip.ontimeupdate?.(); vi.advanceTimersByTime(90_000) })
    expect(end).not.toHaveBeenCalled()
    await act(async () => { await api.togglePause() })
    await act(async () => { vi.advanceTimersByTime(20_000); clip.ontimeupdate?.(); vi.advanceTimersByTime(10_000) })
    expect(end.mock.calls).toEqual([[false]])
    expect(api.failed).toBe(true)
  })
  it('seeks only within the same paused clip and never advances the queue', async () => {
    await mount()
    const { audio, result } = await start('/story.wav')
    Object.assign(audio, { currentTime: 1, duration: 3, paused: true })
    await act(async () => { audio.result.resolve(); await result })
    expect(api.pausedClip).toBeUndefined()
    await act(async () => { await api.togglePause() })
    const clip = api.pausedClip!
    expect(clip.time).toBe(1)
    await act(async () => { clip.seek(100) })
    expect(api.pausedClip?.time).toBeCloseTo(2.95)
    await act(async () => { clip.seek(-1); clip.seek(NaN) })
    expect(api.position()).toBe(0)
    expect(audio.play).toHaveBeenCalledTimes(1)
    const next = await start('/another.wav')
    Object.assign(next.audio, { currentTime: 0.5, duration: 4, paused: true })
    await act(async () => { next.audio.result.resolve(); await next.result; clip.seek(2) })
    expect(api.position()).toBe(0.5)
    expect(api.pausedClip).toBeUndefined()
  })
  it('pauses and resumes the same element without triggering a second clip', async () => {
    await mount()
    const { audio, result } = await start('/story.wav')
    await act(async () => { audio.result.resolve(); await result })
    await act(async () => { await api.togglePause() })
    expect(api.paused).toBe(true)
    expect(audio.pause).toHaveBeenCalledTimes(1)
    await act(async () => { api.setSpeed(1.2); await api.togglePause() })
    expect(api.paused).toBe(false)
    expect(audio).toMatchObject({ playbackRate: 1.2 })
    expect(audio.play).toHaveBeenCalledTimes(2)
    expect(FakeAudio.instances).toHaveLength(1)
    await act(async () => { audio.onended?.() })
    expect(api.activeSrc).toBeNull()
  })
  it('reports natural end and failure once, never a replaced clip', async () => {
    await mount()
    const onEnd = vi.fn()
    await act(async () => { void api.play('/old.wav', { onEnd }) })
    const stale = FakeAudio.instances[0].onended
    await act(async () => { void api.play('/new.wav', { onEnd }) })
    await act(async () => { stale?.() })
    expect(onEnd).not.toHaveBeenCalled()
    const current = FakeAudio.instances[1]
    await act(async () => { current.result.resolve(); await current.result.promise })
    await act(async () => { current.onended?.(); current.onended?.() })
    await act(async () => { void api.play('/missing.wav', { onEnd }) })
    await act(async () => { FakeAudio.instances[2].onerror?.() })
    expect(onEnd.mock.calls).toEqual([[true], [false]])
  })
  it('does nothing on retry before a failure or after successful playback', async () => {
    await mount()
    await act(async () => { await api.retry() })
    expect(FakeAudio.instances).toHaveLength(0)
    const run = await start('/good.wav')
    await act(async () => { run.audio.result.resolve(); await run.result; await api.retry() })
    expect(FakeAudio.instances).toHaveLength(1)
    expect(api).toMatchObject({ playing: true, activeSrc: '/good.wav', failed: false })
  })
  it.each(['reject', 'native-error'])('explicitly retries the last %s source and coalesces taps while native play is pending', async failure => {
    await mount(); const first = await start('/failed.wav')
    await act(async () => {
      if (failure === 'reject') first.audio.result.reject(new Error('decode'))
      else { first.audio.onerror!(); first.audio.result.resolve() }
      await first.result
    })
    expect(api.failed).toBe(true)
    expect(FakeAudio.instances).toHaveLength(1)
    let retry!: Promise<void>, duplicate!: Promise<void>
    await act(async () => { retry = api.retry(); duplicate = api.retry() })
    expect(retry).toBe(duplicate)
    expect(FakeAudio.instances).toHaveLength(2)
    expect(FakeAudio.instances[1].src).toBe('/failed.wav')
    expect(FakeAudio.instances[1].play).toHaveBeenCalledOnce()
    expect(api.failed).toBe(false)
    await act(async () => { FakeAudio.instances[1].result.resolve(); await retry })
    expect(api).toMatchObject({ playing: true, activeSrc: '/failed.wav', failed: false })
  })
  it('allows a different play during retry and never replaces its failure target with stale callbacks', async () => {
    await mount(); const first = await start('/first.wav')
    await act(async () => { first.audio.result.reject(new Error('first')); await first.result })
    let pending!: Promise<void>
    await act(async () => { pending = api.retry() })
    const old = FakeAudio.instances[1], oldError = old.onerror!
    const next = await start('/new.wav')
    await act(async () => { next.audio.result.reject(new Error('new')); await next.result; oldError(); old.result.resolve(); await pending })
    expect(api.failed).toBe(true)
    await act(async () => { pending = api.retry() })
    expect(FakeAudio.instances.at(-1)?.src).toBe('/new.wav')
    await act(async () => { FakeAudio.instances.at(-1)!.result.resolve(); await pending })
    expect(api).toMatchObject({ playing: true, activeSrc: '/new.wav', failed: false })
  })
  it('treats Audio construction failure as retryable without throwing to the caller', async () => {
    await mount()
    vi.stubGlobal('Audio', class { constructor() { throw new Error('audio unavailable') } })
    await act(async () => { await api.play('/constructor.wav') })
    expect(api).toMatchObject({ failed: true, playing: false, activeSrc: null })
    vi.stubGlobal('Audio', FakeAudio)
    let pending!: Promise<void>
    await act(async () => { pending = api.retry() })
    expect(FakeAudio.instances[0].src).toBe('/constructor.wav')
    await act(async () => { FakeAudio.instances[0].result.resolve(); await pending })
    expect(api.failed).toBe(false)
  })
  it('allows another explicit retry after a native error even when its play promise is still pending', async () => {
    await mount(); const first = await start('/word.wav')
    await act(async () => { first.audio.onerror!() })
    let retry!: Promise<void>, again!: Promise<void>
    await act(async () => { retry = api.retry() })
    const second = FakeAudio.instances[1]
    await act(async () => { second.onerror!() })
    await act(async () => { again = api.retry() })
    expect(FakeAudio.instances).toHaveLength(3)
    await act(async () => { first.audio.result.resolve(); second.result.resolve(); FakeAudio.instances[2].result.resolve(); await Promise.all([first.result, retry, again]) })
    expect(api).toMatchObject({ failed: false, playing: true, activeSrc: '/word.wav' })
  })
  it.each(['hidden', 'pagehide', 'unmount'])('does not automatically retry a failure after %s', async event => {
    await mount(); const first = await start('/failed.wav')
    await act(async () => { first.audio.result.reject(new Error('decode')); await first.result })
    await act(async () => {
      if (event === 'hidden') { visible = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); await api.retry() }
      else if (event === 'pagehide') window.dispatchEvent(new Event('pagehide'))
      else { root!.unmount(); root = null; await api.retry() }
      visible = 'visible'; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow'))
    })
    expect(FakeAudio.instances).toHaveLength(1)
  })
  it('calls native play immediately and exposes the requested source before playback resolves', async () => {
    await mount()
    let result!: Promise<void>
    await act(async () => { result = api.play('/word.wav'); expect(FakeAudio.instances[0].play).toHaveBeenCalledOnce() })
    expect(api.activeSrc).toBe('/word.wav'); expect(api.playing).toBe(false)
    await act(async () => { FakeAudio.instances[0].result.resolve(); await result })
    expect(api.playing).toBe(true); expect(api.failed).toBe(false)
  })
  it('stops the previous source and ignores its delayed successful play result', async () => {
    await mount(); const first = await start('/first.wav'), second = await start('/second.wav')
    expect(first.audio.pause).toHaveBeenCalledOnce()
    expect(first.audio.onended).toBeNull(); expect(first.audio.onerror).toBeNull()
    await act(async () => { first.audio.result.resolve(); await first.result })
    expect(api.activeSrc).toBe('/second.wav'); expect(api.playing).toBe(false)
    await act(async () => { second.audio.result.resolve(); await second.result })
    expect(api.playing).toBe(true)
  })
  it('ignores stale failure, ended and error callbacks after a newer source starts', async () => {
    await mount(); const first = await start('/first.wav'), ended = first.audio.onended!, error = first.audio.onerror!
    const second = await start('/second.wav')
    await act(async () => { second.audio.result.resolve(); await second.result; first.audio.result.reject(new Error('aborted old audio')); await first.result; ended(); error() })
    expect(api).toMatchObject({ activeSrc: '/second.wav', playing: true, failed: false })
  })
  it('clears the active source on actual end and cannot be revived by late play resolution', async () => {
    await mount(); const run = await start('/word.wav')
    await act(async () => { run.audio.onended!(); run.audio.result.resolve(); await run.result })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: false })
  })
  it('exposes active playback failure and clears it when replaying', async () => {
    await mount(); const run = await start('/word.wav')
    await act(async () => { run.audio.result.reject(new Error('decode failed')); await run.result })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: true })
    const retry = await start('/word.wav')
    expect(api.failed).toBe(false)
    await act(async () => { retry.audio.result.resolve(); await retry.result })
    expect(api.playing).toBe(true)
  })
  it('handles a native error event without letting its pending promise restore playback', async () => {
    await mount(); const run = await start('/word.wav')
    await act(async () => { run.audio.onerror!(); run.audio.result.resolve(); await run.result })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: true })
    expect(run.audio.pause).toHaveBeenCalledOnce()
  })
  it('stops on hidden and neither visibility return nor a hidden play request auto-resumes', async () => {
    await mount(); const run = await start('/word.wav')
    await act(async () => { run.audio.result.resolve(); await run.result })
    await act(async () => { visible = 'hidden'; document.dispatchEvent(new Event('visibilitychange')) })
    expect(api).toMatchObject({ activeSrc: null, playing: false })
    await act(async () => { await api.play('/hidden.wav'); visible = 'visible'; document.dispatchEvent(new Event('visibilitychange')) })
    expect(FakeAudio.instances).toHaveLength(1); expect(run.audio.pause).toHaveBeenCalledOnce()
    expect(api.playing).toBe(false)
  })
  it('stops on pagehide and does not resume on pageshow', async () => {
    await mount(); const run = await start('/word.wav')
    await act(async () => { window.dispatchEvent(new Event('pagehide')); window.dispatchEvent(new Event('pageshow')); run.audio.result.resolve(); await run.result })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: false })
    expect(run.audio.play).toHaveBeenCalledOnce()
  })
  it('works after StrictMode effect replay and removes listeners on unmount', async () => {
    await mount(true); const run = await start('/word.wav')
    await act(async () => { run.audio.result.resolve(); await run.result })
    expect(api.playing).toBe(true)
    await act(async () => { root!.unmount(); root = null })
    expect(run.audio.pause).toHaveBeenCalledOnce()
    window.dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange'))
    expect(run.audio.pause).toHaveBeenCalledOnce()
  })
  it('ignores an unresolved play rejection after explicit stop', async () => {
    await mount(); const run = await start('/word.wav')
    await act(async () => { api.stop(); run.audio.result.reject(new Error('abort')); await run.result })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: false })
  })
  it('forgets a failed source on explicit stop and ignores its late error and rejection', async () => {
    await mount(); const run = await start('/closed-popup.wav'), lateError = run.audio.onerror!
    await act(async () => { lateError() })
    expect(api.failed).toBe(true)
    await act(async () => { api.stop(); await api.retry(); lateError(); run.audio.result.reject(new Error('late decode')); await run.result; await api.retry() })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: false })
    expect(FakeAudio.instances).toHaveLength(1)
  })
  it.each(['pagehide', 'hidden'])('forgets a failed source on %s so return and explicit retry cannot replay it', async event => {
    await mount(); const run = await start('/closed-view.wav')
    await act(async () => { run.audio.result.reject(new Error('decode')); await run.result })
    expect(api.failed).toBe(true)
    await act(async () => {
      if (event === 'hidden') { visible = 'hidden'; document.dispatchEvent(new Event('visibilitychange')) }
      else window.dispatchEvent(new Event('pagehide'))
      visible = 'visible'; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow'))
      await api.retry()
    })
    expect(api).toMatchObject({ activeSrc: null, playing: false, failed: false })
    expect(FakeAudio.instances).toHaveLength(1)
  })
})
