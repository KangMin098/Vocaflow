// apps/web/src/components/kids/__tests__/activities.test.tsx
// @vitest-environment happy-dom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsActivityView } from '../Activities'
import { useVoiceRecorder } from '../useVoiceRecorder'
import type { KidsActivity, KidsWord } from '../contracts'

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { id: 'test', instruction: '들어요', instructionAudio: audio }
let root: Root | null = null
const host = document.createElement('div')
document.body.append(host)
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
function render(node: React.ReactNode) { root = createRoot(host); act(() => root?.render(node)) }
afterEach(() => { act(() => root?.unmount()); root = null; host.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })
const screen = {
  queryByRole(role: string, options?: { name: string }) { return role === 'textbox' ? host.querySelector<HTMLInputElement>('input') : role === 'application' ? host.querySelector('[role="application"]') : Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(button => button.getAttribute('aria-label') === options?.name) ?? null },
  getByRole(role: string, options?: { name: string }) { const element = screen.queryByRole(role, options); if (!element) throw new Error(`Missing ${role} ${options?.name}`); return element },
}
const fireEvent = {
  click(element: Element) { act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true }))) },
  keyDown(element: Element, key: string) { act(() => element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))) },
  pointer(element: Element, type: string, clientX: number, clientY: number) { act(() => element.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, isPrimary: true, pointerType: 'pen', bubbles: true }))) },
}

describe('Kids local microphone lifecycle', () => {
  let api: ReturnType<typeof useVoiceRecorder>
  function VoiceHarness() { api = useVoiceRecorder(); return <output data-status={api.status} /> }
  class Recorder {
    static instances: Recorder[] = []
    static isTypeSupported = () => true
    state: RecordingState = 'inactive'
    mimeType = 'audio/mp4'
    ondataavailable: ((event: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    onerror: (() => void) | null = null
    start = vi.fn(() => { this.state = 'recording' })
    // Native stop changes state first; final data and stop arrive asynchronously.
    stop = vi.fn(() => { this.state = 'inactive' })
    constructor(readonly media: MediaStream) { Recorder.instances.push(this) }
    finish() { this.ondataavailable?.({ data: new Blob(['local voice'], { type: this.mimeType }) }); this.onstop?.() }
  }
  let visible: DocumentVisibilityState, getUserMedia: ReturnType<typeof vi.fn>, originalMedia: PropertyDescriptor | undefined
  const media = () => { const stop = vi.fn(); return { stream: { getTracks: () => [{ stop }] } as unknown as MediaStream, stop } }
  const repeat: KidsActivity = { ...base, kind: 'repeat', target: sun }
  async function tapMic() { await act(async () => { screen.getByRole('button', { name: '내 목소리 녹음' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) }) }
  function hide() { act(() => { visible = 'hidden'; document.dispatchEvent(new Event('visibilitychange')) }) }
  function show() { act(() => { visible = 'visible'; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow')) }) }
  beforeEach(() => {
    visible = 'visible'; Recorder.instances = []; getUserMedia = vi.fn()
    originalMedia = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    vi.stubGlobal('MediaRecorder', Recorder)
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible)
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local-voice')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.useFakeTimers()
  })
  afterEach(() => {
    if (originalMedia) Object.defineProperty(navigator, 'mediaDevices', originalMedia)
    else Reflect.deleteProperty(navigator, 'mediaDevices')
  })
  it('exposes requesting and cancels a pending permission without starting its late stream', async () => {
    const input = media(); let resolve!: (stream: MediaStream) => void
    getUserMedia.mockReturnValue(new Promise<MediaStream>(yes => { resolve = yes }))
    render(<VoiceHarness />)
    const initial = { start: api.start, stopRecording: api.stopRecording, cancel: api.cancel }
    let pending!: Promise<void>
    await act(async () => { pending = api.start(); void api.start() })
    expect(api.status).toBe('requesting'); expect(getUserMedia).toHaveBeenCalledOnce()
    act(() => api.cancel()); expect(api.status).toBe('idle')
    await act(async () => { resolve(input.stream); await pending })
    expect(input.stop).toHaveBeenCalledOnce(); expect(Recorder.instances).toHaveLength(0)
    expect({ start: api.start, stopRecording: api.stopRecording, cancel: api.cancel }).toEqual(initial)
  })
  it('exposes a completed local recording and revokes it when explicitly cancelled', async () => {
    const input = media(); getUserMedia.mockResolvedValue(input.stream)
    render(<VoiceHarness />)
    await act(async () => api.start()); expect(api.status).toBe('recording')
    act(() => api.stopRecording()); expect(input.stop).toHaveBeenCalled()
    act(() => Recorder.instances[0].finish()); expect(api.status).toBe('ready'); expect(api.recording).toBe('blob:local-voice')
    act(() => api.cancel()); expect(api.status).toBe('idle'); expect(api.recording).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-voice')
  })
  it('reports unsupported recording without requesting microphone access', async () => {
    vi.stubGlobal('MediaRecorder', undefined)
    render(<VoiceHarness />)
    await act(async () => api.start())
    expect(api.status).toBe('unavailable'); expect(api.unavailableReason).toBe('unsupported'); expect(getUserMedia).not.toHaveBeenCalled()
  })
  it('distinguishes permission denial from a failed capture', async () => {
    getUserMedia.mockRejectedValue(new DOMException('denied', 'NotAllowedError'))
    render(<VoiceHarness />)
    await act(async () => api.start())
    expect(api.status).toBe('unavailable'); expect(api.unavailableReason).toBe('permission')
    getUserMedia.mockRejectedValue(new Error('capture failed'))
    await act(async () => api.start())
    expect(api.unavailableReason).toBe('capture')
  })
  it.each(['hidden', 'pagehide'])('releases microphone and timeout on %s without automatically restarting', async event => {
    const input = media(); getUserMedia.mockResolvedValue(input.stream)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); const recorder = Recorder.instances[0]
    expect(recorder.start).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(1)
    if (event === 'hidden') hide(); else act(() => window.dispatchEvent(new Event('pagehide')))
    expect(recorder.stop).toHaveBeenCalledOnce(); expect(input.stop).toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0)
    show(); act(() => { recorder.finish(); vi.advanceTimersByTime(20000) })
    expect(getUserMedia).toHaveBeenCalledOnce(); expect(URL.createObjectURL).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-repeat-scene')?.getAttribute('data-recording')).toBe('false')
  })
  it.each(['hidden', 'pagehide', 'unmount'])('rejects a late permission stream after %s', async event => {
    const input = media(); let resolve!: (stream: MediaStream) => void
    getUserMedia.mockReturnValue(new Promise<MediaStream>(yes => { resolve = yes }))
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); await tapMic(); expect(getUserMedia).toHaveBeenCalledOnce()
    if (event === 'hidden') { hide(); show() }
    else if (event === 'pagehide') { act(() => window.dispatchEvent(new Event('pagehide'))); show() }
    else { act(() => root!.unmount()); root = null }
    await act(async () => resolve(input.stream))
    expect(input.stop).toHaveBeenCalledOnce(); expect(Recorder.instances).toHaveLength(0); expect(vi.getTimerCount()).toBe(0)
  })
  it('ignores old data, stop and error events while a new recording is active', async () => {
    const first = media(), second = media(); getUserMedia.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); const old = Recorder.instances[0]; hide(); show(); await tapMic()
    act(() => { old.finish(); old.onerror?.() })
    expect(host.querySelector('.kids-repeat-scene')?.getAttribute('data-recording')).toBe('true')
    expect(second.stop).not.toHaveBeenCalled(); expect(Recorder.instances[1].stop).not.toHaveBeenCalled()
    expect(URL.createObjectURL).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(1)
  })
  it('keeps a newer microphone alive when an invalidated permission request rejects', async () => {
    let reject!: (error: Error) => void
    const second = media()
    getUserMedia.mockReturnValueOnce(new Promise<MediaStream>((_, no) => { reject = no })).mockResolvedValueOnce(second.stream)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); hide(); show(); await tapMic()
    await act(async () => reject(new Error('old permission denied')))
    expect(second.stop).not.toHaveBeenCalled(); expect(host.querySelector('.kids-repeat-scene')?.getAttribute('data-recording')).toBe('true')
  })
  it('stops tracks immediately at 15 seconds and waits for local final data', async () => {
    const input = media(), play = vi.fn(), complete = vi.fn(); getUserMedia.mockResolvedValue(input.stream)
    render(<KidsActivityView activity={repeat} play={play} onComplete={complete} />)
    await tapMic(); act(() => vi.advanceTimersByTime(15000))
    expect(input.stop).toHaveBeenCalled(); expect(Recorder.instances[0].stop).toHaveBeenCalledOnce()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    act(() => Recorder.instances[0].finish())
    fireEvent.click(screen.getByRole('button', { name: '내 목소리 듣기' }))
    expect(play).toHaveBeenCalledWith('blob:local-voice'); expect(complete).not.toHaveBeenCalled()
    act(() => root!.unmount()); root = null; expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-voice')
  })
  it('retains recording after StrictMode setup and releases tracks on manual stop and unmount', async () => {
    const input = media(); getUserMedia.mockResolvedValue(input.stream)
    render(<StrictMode><KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} /></StrictMode>)
    await tapMic(); expect(Recorder.instances[0].start).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: '녹음 끝내기' }))
    expect(input.stop).toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0)
    act(() => root!.unmount()); root = null
    act(() => Recorder.instances[0].finish()); expect(URL.createObjectURL).not.toHaveBeenCalled()
  })
  it('releases a failed recorder and permits an explicit retry', async () => {
    const first = media(), second = media(); getUserMedia.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); act(() => Recorder.instances[0].onerror?.())
    expect(first.stop).toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0)
    await tapMic(); expect(Recorder.instances[1].start).toHaveBeenCalledOnce()
  })
  it('offers pictorial cancellation while permission is pending and rejects its late stream', async () => {
    const input = media(); let resolve!: (stream: MediaStream) => void
    getUserMedia.mockReturnValue(new Promise<MediaStream>(yes => { resolve = yes }))
    const complete = vi.fn(), stopAudio = vi.fn(), capture = vi.fn()
    render(<KidsActivityView activity={repeat} play={vi.fn()} stopAudio={stopAudio} onCaptureChange={capture} onComplete={complete} />)
    await tapMic()
    expect(stopAudio).toHaveBeenCalledOnce()
    expect(capture).toHaveBeenLastCalledWith(true)
    expect((screen.getByRole('button', { name: '내 목소리 녹음' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByRole('button', { name: '녹음 없이 소리 내어 말했어요' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '녹음 취소' }))
    expect(capture).toHaveBeenLastCalledWith(false)
    expect(screen.queryByRole('button', { name: '녹음 없이 소리 내어 말했어요' })).not.toBeNull()
    await act(async () => resolve(input.stream))
    expect(input.stop).toHaveBeenCalledOnce(); expect(Recorder.instances).toHaveLength(0)
    expect(complete).not.toHaveBeenCalled()
  })
  it('waits for final audio data without replaying an older recording or advancing', async () => {
    getUserMedia.mockResolvedValue(media().stream)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); fireEvent.click(screen.getByRole('button', { name: '녹음 끝내기' }))
    expect(host.querySelector('[data-voice-state]')?.getAttribute('data-voice-state')).toBe('finalizing')
    expect(screen.queryByRole('button', { name: '내 목소리 듣기' })).toBeNull()
    expect(screen.queryByRole('button', { name: '녹음 없이 소리 내어 말했어요' })).toBeNull()
    act(() => Recorder.instances[0].finish())
    expect(screen.queryByRole('button', { name: '내 목소리 듣기' })).not.toBeNull()
  })
  it('sends one repeat completion at a time and permits the same attempt after failure', async () => {
    let reject!: (error: Error) => void
    const complete = vi.fn().mockImplementationOnce(() => new Promise((_, no) => { reject = no })).mockResolvedValue(undefined)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={complete} />)
    const button = screen.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' })
    act(() => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })); button.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledOnce()
    expect((screen.getByRole('button', { name: '내 목소리 녹음' }) as HTMLButtonElement).disabled).toBe(true)
    await act(async () => reject(new Error('offline')))
    await act(async () => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(complete).toHaveBeenCalledTimes(2); expect(complete.mock.calls[1]).toEqual(complete.mock.calls[0])
  })
  it('releases an active recorder on unmount and ignores its delayed final data', async () => {
    const input = media(); getUserMedia.mockResolvedValue(input.stream)
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    await tapMic(); act(() => root!.unmount()); root = null
    expect(input.stop).toHaveBeenCalled(); expect(Recorder.instances[0].stop).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0)
    act(() => Recorder.instances[0].finish()); expect(URL.createObjectURL).not.toHaveBeenCalled()
  })
})

describe('Kids activity evidence', () => {
  it('marks only the target prompt when its actual audio is playing', () => {
    const activity: KidsActivity = { ...base, kind: 'listen', target: sun, choices: [sun, moon] }
    render(<KidsActivityView activity={activity} play={vi.fn()} onComplete={vi.fn()} playingAudio={audio} />)
    expect(host.querySelector('.kids-prompt')?.getAttribute('data-speaking')).toBe('true')
    expect(host.querySelector('.kids-answer[data-speaking]')).toBeNull()
    act(() => root!.render(<KidsActivityView activity={activity} play={vi.fn()} onComplete={vi.fn()} playingAudio="/other.wav" />))
    expect(host.querySelector('.kids-prompt')?.getAttribute('data-speaking')).toBe('false')
    act(() => root!.render(<KidsActivityView activity={activity} play={vi.fn()} onComplete={vi.fn()} playingAudio={null} />))
    expect(host.querySelector('.kids-prompt')?.getAttribute('data-speaking')).toBe('false')
  })
  it('reports retry, help and correct in tap order even before React rerenders', async () => {
    const onFeedback = vi.fn(), complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon, { ...moon, word: 'star', ko: '별' }] }} play={vi.fn()} onComplete={complete} onFeedback={onFeedback} />)
    act(() => {
      for (const name of ['달', '달', '별', '해', '달']) screen.getByRole('button', { name }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(onFeedback.mock.calls).toEqual([['retry'], ['help'], ['correct']])
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: false, assisted: true, firstResponse: ['moon'] })
  })
  it('submits a solved choice only once while the completion receipt is pending', async () => {
    let resolve!: () => void
    const complete = vi.fn(() => new Promise<void>(yes => { resolve = yes }))
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon] }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '해' }))
    const next = screen.getByRole('button', { name: 'Next activity' })
    act(() => { next.dispatchEvent(new MouseEvent('click', { bubbles: true })); next.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledTimes(1)
    expect((next as HTMLButtonElement).disabled).toBe(true)
    await act(async () => resolve())
    expect((next as HTMLButtonElement).disabled).toBe(false)
  })
  it('allows retrying the same completion evidence after a failed receipt', async () => {
    const complete = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon] }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '해' }))
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('같은 단추를 다시 눌러요')
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledTimes(2)
    expect(complete.mock.calls[1]).toEqual(complete.mock.calls[0])
    expect(host.querySelector('[role="alert"]')).toBeNull()
  })
  it('resumes the server-confirmed book page and keeps its original read identity', async () => {
    const complete = vi.fn(), save = vi.fn().mockResolvedValue(undefined)
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [page, page, page] }} play={vi.fn()} onComplete={complete} onBookBegin={vi.fn().mockResolvedValue({ readId: 'original-read', pageIndex: 2 })} onBookPage={save} />)
    await act(async () => { await Promise.resolve() })
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('2')
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(save).toHaveBeenCalledWith('original-read', 2)
    expect(complete).toHaveBeenCalledOnce()
  })
  it('holds the saved page stable while a receipt is pending, including same-turn back input', async () => {
    let release!: () => void
    const save = vi.fn(() => new Promise<void>(yes => { release = yes })), complete = vi.fn(), stopAudio = vi.fn()
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [page, page] }} play={vi.fn()} stopAudio={stopAudio} onComplete={complete} onBookBegin={vi.fn().mockResolvedValue({ readId: 'read', pageIndex: 1 })} onBookPage={save} />)
    await act(async () => { await Promise.resolve() })
    const back = screen.getByRole('button', { name: '앞 장면' })
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })); back.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect((back as HTMLButtonElement).disabled).toBe(true)
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('1')
    expect(save).toHaveBeenCalledWith('read', 1)
    await act(async () => release())
    expect(complete).toHaveBeenCalledOnce(); expect(stopAudio).toHaveBeenCalledOnce()
  })
  it('does not close a reopened book when the old last-page receipt arrives', async () => {
    let release!: () => void
    const complete = vi.fn(), stopAudio = vi.fn()
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [] }
    const activity: KidsActivity = { ...base, kind: 'book', pages: [page] }
    render(<KidsActivityView key="old" activity={activity} play={vi.fn()} stopAudio={stopAudio} onComplete={complete} onBookPage={() => new Promise<void>(yes => { release = yes })} />)
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    act(() => root!.render(<KidsActivityView key="new" activity={activity} play={vi.fn()} stopAudio={stopAudio} onComplete={complete} />))
    await act(async () => release())
    expect(complete).not.toHaveBeenCalled(); expect(stopAudio).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('0')
  })
  it('stops previous page sound on forward and backward navigation', async () => {
    const stopAudio = vi.fn()
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [page, page] }} play={vi.fn()} stopAudio={stopAudio} onComplete={vi.fn()} />)
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(stopAudio).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: '앞 장면' }))
    expect(stopAudio).toHaveBeenCalledTimes(2)
  })
  it('saves book pages in order, keeps a stable read id and retries before turning', async () => {
    const complete = vi.fn(), begin = vi.fn().mockResolvedValue(undefined)
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    const page = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [page, page] }} play={vi.fn()} onComplete={complete} onBookBegin={begin} onBookPage={save} />)
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('0')
    expect(complete).not.toHaveBeenCalled()
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(save.mock.calls[1]).toEqual(save.mock.calls[0])
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: '앞 장면' }))
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(save).toHaveBeenCalledTimes(2)
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(begin).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[2]).toEqual([save.mock.calls[0][0], 1])
    expect(complete).toHaveBeenCalledTimes(1)
  })
  it('preserves the first incorrect answer after retries and provides a visible hint', async () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon, { ...moon, word: 'star', ko: '별' }] }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '달' }))
    fireEvent.click(screen.getByRole('button', { name: '별' }))
    expect(screen.getByRole('button', { name: '해' }).className).toContain('kids-hint')
    fireEvent.click(screen.getByRole('button', { name: '해' }))
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: false, assisted: true, firstResponse: ['moon'] })
  })
  it('hint ladder: first miss folds that picture, second miss lights the answer', async () => {
    const complete = vi.fn(), star = { ...moon, word: 'star', ko: '별' }
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon, star] }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '달' }))
    expect(screen.getByRole('button', { name: '달' }).getAttribute('data-choice-state')).toBe('out')
    expect(screen.getByRole('button', { name: '해' }).getAttribute('data-choice-state')).toBe('idle')
    fireEvent.click(screen.getByRole('button', { name: '별' }))
    expect(screen.getByRole('button', { name: '해' }).getAttribute('data-choice-state')).toBe('hint')
    fireEvent.click(screen.getByRole('button', { name: '해' }))
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: false, assisted: true, firstResponse: ['moon'] })
  })
  it('replays the same target audio, marks only the attempted card and returns focus to the picture prompt', async () => {
    const play = vi.fn(), complete = vi.fn()
    const target = { ...sun, audio: '/kids/media/test/sun.wav' }
    render(<KidsActivityView activity={{ ...base, instructionAudio: '/kids/media/test/listen.wav', kind: 'listen', target, choices: [target, moon] }} play={play} onComplete={complete} />)
    const correct = screen.getByRole('button', { name: '해' })
    const wrong = screen.getByRole('button', { name: '달' })
    expect(host.querySelector('.kids-response-dock')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Next activity' })).toBeNull()
    fireEvent.click(wrong)
    expect(play).toHaveBeenLastCalledWith(target.audio)
    // 도움 사다리: 틀린 그림은 접히고, 하나만 남은 정답은 비춘다.
    expect(wrong.getAttribute('data-choice-state')).toBe('out')
    expect((wrong as HTMLButtonElement).disabled).toBe(true)
    expect(correct.getAttribute('data-choice-state')).toBe('hint')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '낱말 다시 듣기' }))
    expect(Array.from(host.querySelectorAll('button')).every(button => button.textContent === '')).toBe(true)
    expect(complete).not.toHaveBeenCalled()
    fireEvent.click(correct)
    expect(correct.getAttribute('data-choice-state')).toBe('solved')
    expect(wrong.getAttribute('data-choice-state')).toBe('idle')
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: false, assisted: false, firstResponse: ['moon'] })
  })
  it('keeps the first response even when several choices occur before React renders again', async () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon] }} play={vi.fn()} onComplete={complete} />)
    act(() => {
      screen.getByRole('button', { name: '달' }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
      screen.getByRole('button', { name: '해' }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
      screen.getByRole('button', { name: '달' }).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'listen', firstCorrect: false, assisted: false, firstResponse: ['moon'] })
  })
  it('keeps intended letter tiles while replaying the target word after an initial-sound retry', async () => {
    const play = vi.fn(), complete = vi.fn()
    const target = { ...sun, audio: '/kids/media/test/sun.wav' }
    render(<KidsActivityView activity={{ ...base, kind: 'initial', target, choices: [{ letter: 'S', audio }, { letter: 'M', audio }, { letter: 'T', audio }], answer: 'S' }} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '글자 M' }))
    fireEvent.click(screen.getByRole('button', { name: '글자 T' }))
    expect(play).toHaveBeenLastCalledWith(target.audio)
    const answer = screen.getByRole('button', { name: '글자 S' })
    expect(answer.textContent).toBe('S')
    expect(answer.getAttribute('data-choice-state')).toBe('hint')
    expect(screen.getByRole('button', { name: '글자 M' }).getAttribute('data-choice-state')).toBe('out')
    fireEvent.click(answer)
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ independent: true, activityId: 'test', kind: 'initial', firstCorrect: false, assisted: true, firstResponse: ['M'] })
  })
  it('supports keyboard tracing without treating input as mastery', async () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={complete} />)
    expect(screen.queryByRole('button', { name: 'Next activity' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(host.querySelector('.kids-trace-guide-start')).not.toBeNull()
    expect(host.querySelector('.kids-trace-guide-arrow')).not.toBeNull()
    expect(host.querySelector('.kids-trace-ink')).toBeNull()
    fireEvent.keyDown(screen.getByRole('application'), 'ArrowUp')
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L272,60')
    expect(screen.getByRole('application').getAttribute('data-drawn')).toBe('true')
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'trace', firstCorrect: null, assisted: false })
  })
  it('keeps authored guides after clearing input and does not infer stroke order for unprepared letters', () => {
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />)
    fireEvent.keyDown(screen.getByRole('application'), 'ArrowLeft')
    fireEvent.click(screen.getByRole('button', { name: '지우고 다시 그리기' }))
    expect(host.querySelector('.kids-trace-ink')).toBeNull()
    expect(host.querySelector('.kids-trace-guide-road')).not.toBeNull()
    expect(screen.getByRole('application').getAttribute('data-drawn')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Next activity' })).toBeNull()
    act(() => root?.render(<KidsActivityView key="other" activity={{ ...base, kind: 'trace', letter: 'A', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />))
    expect(host.querySelector('.kids-trace-guide')).toBeNull()
    expect(host.querySelector('.kids-trace-letter')?.textContent).toBe('A')
  })
  it('draws pen input in the pad, clamps its boundary and stops on cancellation', () => {
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />)
    const pad = screen.getByRole('application')
    Object.assign(pad, { setPointerCapture: vi.fn() })
    vi.spyOn(pad, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 300 } as DOMRect)
    fireEvent.pointer(pad, 'pointerdown', 272, 70)
    expect(screen.queryByRole('button', { name: 'Next activity' })).toBeNull()
    fireEvent.pointer(pad, 'pointermove', -20, 400)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L5,295')
    fireEvent.pointer(pad, 'pointercancel', 5, 295)
    fireEvent.pointer(pad, 'pointermove', 200, 150)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L5,295')
    expect(screen.queryByRole('button', { name: 'Next activity' })).not.toBeNull()
  })
  it('lights the letter road where the child traces, ignores a resting palm after a pen, and never grades', async () => {
    // 브라우저가 재 주는 길: S 대신 (100,150)→(300,150) 곧은 길로 흉내 낸다.
    const proto = SVGPathElement.prototype as unknown as { getTotalLength?: () => number; getPointAtLength?: (at: number) => { x: number; y: number } }
    proto.getTotalLength = () => 200
    proto.getPointAtLength = (at: number) => ({ x: 100 + at, y: 150 })
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={complete} />)
    const pad = screen.getByRole('application')
    Object.assign(pad, { setPointerCapture: vi.fn() })
    vi.spyOn(pad, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 300 } as DOMRect)
    fireEvent.pointer(pad, 'pointerdown', 100, 150)
    fireEvent.pointer(pad, 'pointermove', 200, 152)
    fireEvent.pointer(pad, 'pointerup', 200, 152)
    const halfLit = host.querySelectorAll('.kids-trace-lit').length
    expect(halfLit).toBeGreaterThan(5)
    expect(pad.getAttribute('data-lit-all')).toBe('false')
    act(() => pad.dispatchEvent(new PointerEvent('pointerdown', { clientX: 50, clientY: 50, pointerId: 9, isPrimary: true, pointerType: 'touch', bubbles: true })))
    expect(host.querySelectorAll('.kids-trace-ink')).toHaveLength(1)
    fireEvent.pointer(pad, 'pointerdown', 200, 150)
    fireEvent.pointer(pad, 'pointermove', 300, 150)
    fireEvent.pointer(pad, 'pointerup', 300, 150)
    expect(pad.getAttribute('data-lit-all')).toBe('true')
    expect(host.querySelector('[role=status]')?.textContent).toContain('길을 다 밝혔어요')
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'trace', firstCorrect: null, assisted: false })
    delete proto.getTotalLength; delete proto.getPointAtLength
  })
  it('keeps a stroke bound to its first pointer and ignores secondary movement and cancellation', () => {
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />)
    const pad = screen.getByRole('application')
    Object.assign(pad, { setPointerCapture: vi.fn() })
    vi.spyOn(pad, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 300 } as DOMRect)
    const other = (type: string) => act(() => { pad.dispatchEvent(new PointerEvent(type, { pointerId: 2, isPrimary: false, pointerType: 'touch', clientX: 10, clientY: 20, bubbles: true })) })
    fireEvent.pointer(pad, 'pointerdown', 272, 70)
    other('pointerdown'); other('pointermove'); other('pointercancel')
    fireEvent.pointer(pad, 'pointermove', 260, 60)
    expect(host.querySelectorAll('.kids-trace-ink')).toHaveLength(1)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L260,60')
    fireEvent.pointer(pad, 'lostpointercapture', 260, 60)
    fireEvent.pointer(pad, 'pointermove', 200, 50)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70 L260,60')
  })
  it.each(['pagehide', 'visibilitychange'])('ends an active stroke at %s and requires a fresh press on return', event => {
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={vi.fn()} />)
    const pad = screen.getByRole('application')
    Object.assign(pad, { setPointerCapture: vi.fn() })
    vi.spyOn(pad, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 300 } as DOMRect)
    fireEvent.pointer(pad, 'pointerdown', 272, 70)
    fireEvent.pointer(pad, 'pointermove', 272, 70)
    expect(screen.queryByRole('button', { name: 'Next activity' })).toBeNull()
    act(() => { if (event === 'pagehide') window.dispatchEvent(new Event(event)); else { vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden'); document.dispatchEvent(new Event(event)) } })
    fireEvent.pointer(pad, 'pointermove', 260, 60)
    expect(host.querySelector('.kids-trace-ink')?.getAttribute('d')).toBe('M272,70')
    fireEvent.pointer(pad, 'pointerdown', 260, 60); fireEvent.pointer(pad, 'pointermove', 250, 50)
    expect(host.querySelectorAll('.kids-trace-ink')).toHaveLength(2)
    expect(host.querySelectorAll('.kids-trace-ink')[1].getAttribute('d')).toBe('M260,60 L250,50')
  })
  it('allows repeating aloud without microphone permission or pronunciation scores', async () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'repeat', target: sun }} play={vi.fn()} onComplete={complete} />)
    await act(async () => { screen.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'repeat', firstCorrect: null, assisted: false })
  })
  it('reads individual book words and records only exposure', async () => {
    const complete = vi.fn(), play = vi.fn()
    const activity: KidsActivity = { ...base, kind: 'book', pages: [{ image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }] }
    render(<KidsActivityView activity={activity} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: 'sun 듣기' }))
    expect(play).toHaveBeenCalledWith(audio)
    expect(screen.getByRole('button', { name: 'sun 듣기' }).closest('.kids-book-picture')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'sun 듣기' }).getAttribute('data-active')).toBe('true')
    expect(host.querySelector('.kids-book-frame .kids-book-picture img')).not.toBeNull()
    expect(Array.from(host.querySelectorAll('button')).every(button => button.textContent === '')).toBe(true)
    expect(host.querySelector('.kids-book-words')).toBeNull()
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'book', firstCorrect: null, assisted: false })
  })
  it('preserves page and hotspot audio bindings and clears the previous page selection', async () => {
    const complete = vi.fn(), play = vi.fn()
    const firstPage = { image: '/kids/media/test/sun.svg', imageAlt: '해', audio: '/kids/media/test/day.wav', words: [{ ...sun, audio: '/kids/media/test/sun.wav' }], hotspots: [{ wordIndex: 0, x: 35, y: 40 }] }
    const secondPage = { image: '/kids/media/test/moon.svg', imageAlt: '달', audio: '/kids/media/test/night.wav', words: [{ ...moon, audio: '/kids/media/test/moon.wav' }], hotspots: [{ wordIndex: 0, x: 65, y: 45 }] }
    render(<KidsActivityView activity={{ ...base, kind: 'book', pages: [firstPage, secondPage] }} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: 'sun 듣기' }))
    expect(play).toHaveBeenLastCalledWith(firstPage.words[0].audio)
    expect((screen.getByRole('button', { name: 'sun 듣기' }) as HTMLElement).style.left).toBe('35%')
    await act(async () => { screen.getByRole('button', { name: 'Next activity' }).dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('1')
    expect(screen.getByRole('button', { name: 'moon 듣기' }).getAttribute('data-active')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'moon 듣기' }))
    expect(play).toHaveBeenLastCalledWith(secondPage.words[0].audio)
    fireEvent.click(screen.getByRole('button', { name: '이 장면 읽어 주기' }))
    expect(play).toHaveBeenLastCalledWith(secondPage.audio)
    expect(screen.getByRole('button', { name: 'moon 듣기' }).getAttribute('data-active')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '앞 장면' }))
    expect(host.querySelector('.kids-book-picture')?.getAttribute('data-page')).toBe('0')
    expect(screen.getByRole('button', { name: 'sun 듣기' }).getAttribute('data-active')).toBe('false')
    expect(complete).not.toHaveBeenCalled()
  })
})
