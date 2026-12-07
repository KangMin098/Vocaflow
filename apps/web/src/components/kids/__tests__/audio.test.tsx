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
  result = deferred()
  play = vi.fn(() => this.result.promise)
  pause = vi.fn()
  constructor(readonly src: string) { FakeAudio.instances.push(this) }
}
let root: Root | null, host: HTMLDivElement, api: ReturnType<typeof useKidsAudio>, visible: DocumentVisibilityState
function Harness() { api = useKidsAudio(); return <output data-active={api.activeSrc ?? ''} data-playing={api.playing} data-failed={api.failed} /> }
async function mount(strict = false) { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(strict ? <React.StrictMode><Harness /></React.StrictMode> : <Harness />)) }
async function start(src: string) { let result!: Promise<void>; await act(async () => { result = api.play(src) }); return { audio: FakeAudio.instances.at(-1)!, result } }
beforeEach(() => { FakeAudio.instances = []; visible = 'visible'; vi.stubGlobal('Audio', FakeAudio); vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; host?.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('Kids audio lifecycle', () => {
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
  it('exposes active playback failure and clears it only when retrying', async () => {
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
})
