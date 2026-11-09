// apps/web/src/hooks/dictation/__tests__/useAudioControl-recovery.test.ts
// 기기 음성 onerror → 최신 재생만 speechFailed. 정지·새 재생·문항 전환·화면 이탈·interrupted 는 실패가 아니다.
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
type Opts = { text: string; onError?: (e: { error: string }) => void }
const lastSpeak = () => d.systemSpeak.mock.calls.at(-1)![0] as Opts
const lastRepeatOnError = () => d.systemRepeat.mock.calls.at(-1)![6] as (e: { error: string }) => void
const hold = () => { const x = deferred(); d.systemSpeak.mockImplementationOnce(() => x.promise); return x }
const holdRepeat = () => { const x = deferred(); d.systemRepeat.mockImplementationOnce(() => x.promise); return x }

it('single play: native onerror on current play → speechFailed after Play returns; no auto retry or engine switch', async () => {
  render()
  const x = hold(); const run = render().play('A', 1)
  await flush(); lastSpeak().onError!({ error: 'synthesis-failed' }); x.resolve(); await run
  const api = render()
  expect(api.speechFailed).toBe(true); expect(api.isPlaying).toBe(false)
  expect(d.systemSpeak).toHaveBeenCalledTimes(1); expect(api.engine).toBe('system'); expect(d.neuralSpeak).not.toHaveBeenCalled()
})

it.each(['play', 'repeat'] as const)('%s rejection shows failure and releases playback without retrying', async mode => {
  render()
  const fn = mode === 'play' ? d.systemSpeak : d.systemRepeat
  fn.mockRejectedValueOnce(new Error('speech-timeout'))
  const pending = mode === 'play' ? render().play('A', 1) : render().repeat('A', 3, 1, 0)
  await expect(pending).resolves.toBeUndefined()
  expect(render().speechFailed).toBe(true)
  expect(render().isPlaying).toBe(false)
  expect(fn).toHaveBeenCalledTimes(1)
  expect(d.neuralSpeak).not.toHaveBeenCalled()
  expect(d.neuralRepeat).not.toHaveBeenCalled()
})

it('late rejection after stop does not mark the next play failed', async () => {
  render()
  const old = hold(), pending = render().play('A', 1)
  await flush()
  render().stop()
  const newer = hold(), playing = render().play('B', 1)
  old.reject(new Error('speech-timeout'))
  await expect(pending).resolves.toBeUndefined()
  expect(render().speechFailed).toBe(false)
  expect(render().isPlaying).toBe(true)
  newer.resolve()
  await playing
})

it('repeat: per-iteration onError passed as optional 7th arg marks current repeat failed', async () => {
  render()
  const x = holdRepeat(); const run = render().repeat('A', 2, 1, 0)
  await flush(); lastRepeatOnError()({ error: 'audio-hardware' }); x.resolve(); await run
  expect(render().speechFailed).toBe(true)
})

it('interrupted / canceled are not failures', async () => {
  render()
  for (const error of ['interrupted', 'canceled']) {
    const x = hold(); const run = render().play('A', 1)
    await flush(); lastSpeak().onError!({ error }); x.resolve(); await run
    expect(render().speechFailed).toBe(false)
  }
})

it('deliberate retry clears at start; success keeps it clear', async () => {
  render()
  const x = hold(); const run = render().play('A', 1)
  await flush(); lastSpeak().onError!({ error: 'synthesis-failed' }); x.resolve(); await run
  expect(render().speechFailed).toBe(true)
  const y = hold(); const retry = render().play('A', 1)
  expect(render().speechFailed).toBe(false)
  await flush(); y.resolve(); await retry
  expect(render().speechFailed).toBe(false); expect(lastSpeak().text).toBe('A')
})

it('old play error after newer play/repeat start cannot mark the newer play', async () => {
  render()
  const x = hold(); const old = render().play('A', 1); await flush(); const oldErr = lastSpeak().onError!
  const y = holdRepeat(); const newer = render().repeat('A', 2, 1, 0); await flush()
  oldErr({ error: 'synthesis-failed' }); x.resolve(); await old
  expect(render().speechFailed).toBe(false); expect(render().isPlaying).toBe(true)
  y.resolve(); await newer
})

it('stop (question change / Esc) clears existing failure and ignores the stopped play late error', async () => {
  render()
  const x = hold(); const run = render().play('A', 1)
  await flush(); lastSpeak().onError!({ error: 'synthesis-failed' }); x.resolve(); await run
  render().stop(); expect(render().speechFailed).toBe(false)
  const y = hold(); const next = render().play('B', 1); await flush(); const err = lastSpeak().onError!
  render().stop(); err({ error: 'synthesis-failed' }); y.resolve(); await next
  expect(render().speechFailed).toBe(false)
})

it('chooseEngine clears failure', async () => {
  render()
  const x = hold(); const run = render().play('A', 1)
  await flush(); lastSpeak().onError!({ error: 'synthesis-failed' }); x.resolve(); await run
  render().chooseEngine('system'); expect(render().speechFailed).toBe(false)
})

it('unmount then late error: no state change', async () => {
  render()
  const x = hold(); const run = render().play('A', 1); await flush(); const err = lastSpeak().onError!
  d.effects.forEach(e => e.cleanup?.()); d.effects = []
  err({ error: 'synthesis-failed' }); x.resolve(); await run
  // 다시 읽기만 한다 — 상태 슬롯은 그대로 남으므로 늦은 오류가 썼다면 여기서 보인다
  expect(render().speechFailed).toBe(false)
  expect(d.systemSpeak).toHaveBeenCalledTimes(1)
})
