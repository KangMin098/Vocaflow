// apps/web/src/hooks/dictation/__tests__/useAudioControl.test.ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const d = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, effects: [] as { deps?: unknown[]; cleanup?: () => void }[], effectCursor: 0, pending: [] as (() => void)[], neuralSpeak: vi.fn(), neuralRepeat: vi.fn(), neuralCancel: vi.fn(), systemSpeak: vi.fn(), systemRepeat: vi.fn(), systemCancel: vi.fn(), order: [] as string[] }))
vi.mock('react', () => ({
  useState: (initial: unknown) => { const index = d.cursor++; if (!(index in d.slots)) d.slots[index] = typeof initial === 'function' ? initial() : initial; return [d.slots[index], (value: unknown) => { d.slots[index] = typeof value === 'function' ? value(d.slots[index]) : value }] },
  useRef: (initial: unknown) => { const index = d.cursor++; if (!(index in d.slots)) d.slots[index] = { current: initial }; return d.slots[index] },
  useCallback: (callback: unknown, deps: unknown[]) => { const index = d.cursor++, previous = d.slots[index] as { callback: unknown; deps: unknown[] } | undefined; if (!previous || deps.some((v, i) => !Object.is(v, previous.deps[i]))) d.slots[index] = { callback, deps }; return (d.slots[index] as { callback: unknown }).callback },
  useEffect: (create: () => (() => void) | undefined, deps?: unknown[]) => { const index = d.effectCursor++, previous = d.effects[index]; if (!previous || !deps || deps.some((v, i) => !Object.is(v, previous.deps?.[i]))) d.pending.push(() => { previous?.cleanup?.(); d.effects[index] = { deps, cleanup: create() } }) },
}))
vi.mock('@/lib/dictation/audio-control', () => ({ hasEnglishVoice: async () => true, AudioController: class { speak(...args: unknown[]) { return d.systemSpeak(...args) } repeat(...args: unknown[]) { return d.systemRepeat(...args) } cancel() { d.systemCancel(); d.order.push('system-cancel') } } }))
vi.mock('@/lib/dictation/neural-voice', () => ({ isPiperSupported: () => true, prewarm: vi.fn(), NeuralVoiceController: class { speak(...args: unknown[]) { return d.neuralSpeak(...args) } repeat(...args: unknown[]) { return d.neuralRepeat(...args) } cancel() { d.neuralCancel(); d.order.push('neural-cancel') } } }))
import { useAudioControl } from '../useAudioControl'
const deferred = () => { let resolve!: () => void, reject!: (e: unknown) => void; const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }
const render = () => {
  d.cursor = 0; d.effectCursor = 0
  // eslint-disable-next-line react-hooks/rules-of-hooks -- actual hook in deterministic state driver; mounted React verified separately
  const api = useAudioControl(); d.pending.splice(0).forEach(effect => effect()); return api
}
beforeEach(() => {
  d.slots = []; d.effects = []; d.pending = []; d.order = []
  for (const fn of [d.neuralSpeak, d.neuralRepeat, d.neuralCancel, d.systemSpeak, d.systemRepeat, d.systemCancel]) fn.mockReset()
  d.neuralSpeak.mockResolvedValue(undefined); d.neuralRepeat.mockResolvedValue(undefined)
  d.systemSpeak.mockImplementation(async () => { d.order.push('system-speak') }); d.systemRepeat.mockResolvedValue(undefined)
  vi.useFakeTimers(); vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: vi.fn() } })
})
afterEach(() => { d.effects.forEach(e => e.cleanup?.()); vi.useRealTimers(); vi.unstubAllGlobals() })
it('system remains default, explicit neural choice preserves preference and repeat arguments', async () => {
  expect(render().engine).toBe('system'); await render().play('one', 0.8); expect(d.systemSpeak).toHaveBeenCalledWith({ text: 'one', rate: 0.8, voiceURI: undefined, onError: expect.any(Function) })
  render().chooseEngine('neural'); await render().repeat('two', 3, 0.9, 500)
  expect(window.localStorage.setItem).toHaveBeenCalledWith('vocaflow:dictation:voice-engine', 'neural'); expect(d.neuralRepeat.mock.calls[0].slice(0, 4)).toEqual(['two', 3, 0.9, 500])
})
it('old completion and iteration after stop/new repeat cannot clear newer playing state', async () => {
  const first = deferred(), next = deferred(); d.neuralRepeat.mockReturnValueOnce(first.promise).mockReturnValueOnce(next.promise)
  render().chooseEngine('neural'); const old = render().repeat('old', 3, 1); const oldIteration = d.neuralRepeat.mock.calls[0][4]
  render().stop(); const newer = render().repeat('new', 3, 1); const newIteration = d.neuralRepeat.mock.calls[1][4]
  newIteration(2); oldIteration(3); first.resolve(); await old; await flush()
  expect(render().isPlaying).toBe(true); expect(render().iteration).toBe(2); next.resolve(); await newer; expect(render().isPlaying).toBe(false)
})
it('old rejection after engine change cannot force fallback or mark the new engine failed', async () => {
  const old = deferred(), system = deferred(); d.neuralSpeak.mockReturnValueOnce(old.promise); d.systemSpeak.mockReturnValueOnce(system.promise)
  render().chooseEngine('neural'); const first = render().play('old', 1)
  render().chooseEngine('system'); const next = render().play('new', 1)
  old.reject(new Error('late')); await first; expect(render().neuralFailed).toBe(false); expect(render().isPlaying).toBe(true); expect(d.systemSpeak).toHaveBeenCalledTimes(1)
  system.resolve(); await next
})
it('current timeout cancels its neural attempt before system fallback and settles state', async () => {
  const never = deferred(); d.neuralSpeak.mockReturnValueOnce(never.promise)
  render().chooseEngine('neural'); const playing = render().play('current', 1); d.order = []
  await vi.advanceTimersByTimeAsync(20000); await playing
  expect(d.order).toEqual(['neural-cancel', 'system-speak']); expect(render().neuralFailed).toBe(true); expect(render().isPlaying).toBe(false)
  never.resolve(); await flush(); expect(d.systemSpeak).toHaveBeenCalledTimes(1)
})
it('stopped old timeout and rejection cannot cancel a newer attempt', async () => {
  const old = deferred(), next = deferred(); d.neuralSpeak.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
  render().chooseEngine('neural'); const first = render().play('old', 1); await vi.advanceTimersByTimeAsync(1000); render().stop()
  const second = render().play('new', 1); const cancels = d.neuralCancel.mock.calls.length
  await vi.advanceTimersByTimeAsync(19000); old.reject(new Error('late')); await first
  expect(d.neuralCancel).toHaveBeenCalledTimes(cancels); expect(d.systemSpeak).not.toHaveBeenCalled(); expect(render().isPlaying).toBe(true)
  next.resolve(); await second
})
it('unmount invalidates late failure/iterations and captured callbacks without fallback', async () => {
  const pending = deferred(); d.neuralRepeat.mockReturnValueOnce(pending.promise)
  render().chooseEngine('neural'); const api = render(), playing = api.repeat('old', 2, 1), iteration = d.neuralRepeat.mock.calls[0][4]
  d.effects.forEach(e => e.cleanup?.()); pending.reject(new Error('late')); iteration(2); await playing
  await api.play('after-unmount', 1); expect(d.systemSpeak).not.toHaveBeenCalled(); expect(d.neuralSpeak).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0)
})
it('current synchronous or undefined rejection cancels then falls back only once', async () => {
  render().chooseEngine('neural'); d.neuralSpeak.mockImplementationOnce(() => { throw new Error('sync') })
  await render().play('sync', 1); expect(d.systemSpeak).toHaveBeenCalledTimes(1)
  render().chooseEngine('neural'); d.neuralSpeak.mockRejectedValueOnce(undefined); await render().play('undefined', 1); expect(d.systemSpeak).toHaveBeenCalledTimes(2)
})
