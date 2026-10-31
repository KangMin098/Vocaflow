// apps/web/src/lib/dictation/__tests__/neural-voice.test.ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const piper = vi.hoisted(() => ({ synthesize: vi.fn() }))
vi.mock('@/lib/echo/piper-tts', () => ({ DEFAULT_PIPER_VOICE: 'fake', isPiperSupported: () => true, piperSynthesize: piper.synthesize }))
const deferred = <T,>() => { let resolve!: (value: T) => void; let reject!: (reason: unknown) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }
type Source = { buffer: unknown; playbackRate: { value: number }; connect: ReturnType<typeof vi.fn>; start: () => void; stop: ReturnType<typeof vi.fn>; onended: (() => void) | null }
let Controller: typeof import('../neural-voice').NeuralVoiceController
let sources: Source[], resume: ReturnType<typeof vi.fn>, suspended: boolean, startFails: boolean
beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers(); sources = []; suspended = false; startFails = false
  resume = vi.fn().mockResolvedValue(undefined)
  piper.synthesize.mockReset().mockImplementation(async (text: string) => ({ audioBuffer: { text } }))
  vi.stubGlobal('window', { AudioContext: class {
    get state() { return suspended ? 'suspended' : 'running' }
    destination = {}
    resume = () => resume()
    createBufferSource() { const node: Source = { buffer: null, playbackRate: { value: 1 }, connect: vi.fn(), start: vi.fn(() => { if (startFails) throw new Error('start') }), stop: vi.fn(), onended: null }; sources.push(node); return node }
  } })
  Controller = (await import('../neural-voice')).NeuralVoiceController
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
it('cancel then repeat starts and configured iterations retain one generation/cache/rate', async () => {
  const c = new Controller(), iterations = vi.fn(); c.cancel()
  const playing = c.repeat('sentence', 3, 0.8, 200, iterations)
  for (let i = 0; i < 3; i++) { await flush(); expect(sources).toHaveLength(i + 1); expect(sources[i].start).toHaveBeenCalledOnce(); expect(sources[i].playbackRate.value).toBe(0.8); sources[i].onended?.(); await flush(); await vi.advanceTimersByTimeAsync(200) }
  await playing; expect(iterations.mock.calls.map(c => c[0])).toEqual([1, 2, 3]); expect(piper.synthesize).toHaveBeenCalledTimes(1)
})
it('old deferred synthesis cannot start after replacement and cancellation settles old call', async () => {
  const old = deferred<{ audioBuffer: AudioBuffer }>(), next = deferred<{ audioBuffer: AudioBuffer }>()
  piper.synthesize.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
  const c = new Controller(), first = c.speak('old', 1), second = c.speak('new', 1)
  await first; old.resolve({ audioBuffer: { text: 'old' } as unknown as AudioBuffer }); await flush(); expect(sources).toHaveLength(0)
  next.resolve({ audioBuffer: { text: 'new' } as unknown as AudioBuffer }); await flush(); expect(sources).toHaveLength(1); expect(sources[0].buffer).toEqual({ text: 'new' })
  sources[0].onended?.(); await second
})
it('late old rejection is handled without rejecting or restarting newer playback', async () => {
  const old = deferred<{ audioBuffer: AudioBuffer }>(); piper.synthesize.mockReturnValueOnce(old.promise)
  const c = new Controller(), first = c.speak('old', 1), next = c.speak('new', 1)
  old.reject(new Error('late')); await first; await flush(); expect(sources).toHaveLength(1); sources[0].onended?.(); await next
})
it('cancel during context.resume prevents late old playback, including overlapping new resume', async () => {
  suspended = true; const old = deferred<void>(), next = deferred<void>(); resume.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
  const c = new Controller(), first = c.speak('old', 1); await flush(); expect(resume).toHaveBeenCalledOnce()
  c.cancel(); const second = c.speak('new', 1); await flush(); old.resolve(); await first; await flush(); expect(sources).toHaveLength(0)
  next.resolve(); await flush(); expect(sources).toHaveLength(1); sources[0].onended?.(); await second
})
it('late source onended never clears the current source pointer', async () => {
  const c = new Controller(), first = c.speak('old', 1); await flush(); const oldEnd = sources[0].onended
  const next = c.speak('new', 1); await first; await flush(); oldEnd?.(); c.cancel(); await next
  expect(sources[0].stop).toHaveBeenCalledOnce(); expect(sources[1].stop).toHaveBeenCalledOnce()
})
it('cancel during repeat silence clears timer and settles without another old iteration', async () => {
  const c = new Controller(), iterations = vi.fn(), playing = c.repeat('old', 3, 1, 1000, iterations)
  await flush(); sources[0].onended?.(); await flush(); expect(vi.getTimerCount()).toBe(1)
  c.cancel(); await playing; expect(vi.getTimerCount()).toBe(0); await vi.advanceTimersByTimeAsync(2000); expect(iterations).toHaveBeenCalledTimes(1)
  const next = c.repeat('new', 1, 1, 1000, iterations); await flush(); expect(sources).toHaveLength(2); sources[1].onended?.(); await next
})
it('current synthesis/resume failures reject for fallback, source-start failure is not swallowed', async () => {
  const c = new Controller(); piper.synthesize.mockRejectedValueOnce(new Error('synthesis')); await expect(c.speak('bad', 1)).rejects.toThrow('synthesis')
  suspended = true; resume.mockRejectedValueOnce(new Error('resume')); await expect(c.speak('resume', 1)).rejects.toThrow('resume')
  suspended = false; startFails = true
  await expect(c.speak('start', 1)).rejects.toThrow('start')
})
