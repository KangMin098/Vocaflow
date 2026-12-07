// apps/web/src/components/kids/__tests__/play-device-setup.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayDeviceSetup } from '../PlayDeviceSetup'

const mocks = vi.hoisted(() => ({
  audio: { playing: false, activeSrc: null as string | null, failed: false, play: vi.fn(), stop: vi.fn() },
  voice: { status: 'idle', unavailableReason: null as 'unsupported' | 'permission' | 'capture' | null, recording: null as string | null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() },
  audioMounted: vi.fn(), audioUnmounted: vi.fn(), voiceMounted: vi.fn(), voiceUnmounted: vi.fn(), track: vi.fn(),
}))
vi.mock('../useKidsAudio', async () => {
  const { useEffect } = await import('react')
  return { useKidsAudio: () => {
    useEffect(() => { mocks.audioMounted(); return () => mocks.audioUnmounted() }, [])
    return mocks.audio
  } }
})
vi.mock('../useVoiceRecorder', async () => {
  const { useEffect } = await import('react')
  return { useVoiceRecorder: () => {
    useEffect(() => { mocks.voiceMounted(); return () => mocks.voiceUnmounted() }, [])
    return mocks.voice
  } }
})
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))

const sample = '/kids/media/test/device-check.wav'
let root: Root
let host: HTMLDivElement
let standalone = false
let listener: (() => void) | undefined
let removeListener: ReturnType<typeof vi.fn>
let originalStandalone: PropertyDescriptor | undefined

function render() { act(() => root.render(<PlayDeviceSetup sampleAudio={sample} />)) }
function button(name: string) {
  const found = [...host.querySelectorAll('button')].find(element => element.textContent?.includes(name))
  if (!found) throw new Error(`Missing button: ${name}`)
  return found
}
function click(name: string) { act(() => button(name).click()) }
function open() { click('패드 준비 확인') }

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  Object.assign(mocks.audio, { playing: false, activeSrc: null, failed: false })
  Object.assign(mocks.voice, { status: 'idle', recording: null, unavailableReason: null })
  mocks.audio.play.mockResolvedValue(undefined)
  mocks.voice.start.mockResolvedValue(undefined)
  standalone = false; listener = undefined; removeListener = vi.fn()
  originalStandalone = Object.getOwnPropertyDescriptor(navigator, 'standalone')
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: false })
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
    get matches() { return standalone }, media: '(display-mode: standalone)', onchange: null,
    addEventListener: vi.fn((_event, callback) => { listener = callback as () => void }),
    removeEventListener: removeListener, addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  }) as MediaQueryList)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  render()
})
afterEach(() => {
  act(() => root.unmount()); host.remove()
  if (originalStandalone) Object.defineProperty(navigator, 'standalone', originalStandalone)
  else Reflect.deleteProperty(navigator, 'standalone')
  vi.restoreAllMocks()
})

describe('Play guardian device checks', () => {
  it('stays folded initially and opening never requests microphone permission or plays audio', () => {
    expect(button('패드 준비 확인').getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelector('#play-device-checks')).toBeNull()
    expect(mocks.voiceMounted).not.toHaveBeenCalled()
    open()
    expect(button('패드 준비 확인').getAttribute('aria-expanded')).toBe('true')
    expect(mocks.voiceMounted).toHaveBeenCalledOnce()
    expect(mocks.voice.start).not.toHaveBeenCalled()
    expect(mocks.audio.play).not.toHaveBeenCalled()
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'device_open', activity: 'none' } })
  })

  it('requires actual matching sample playback and then a manual sound confirmation', () => {
    open()
    expect(button('소리가 들려요').disabled).toBe(true)
    click('안내 소리 듣기')
    expect(mocks.audio.play).toHaveBeenCalledWith(sample)
    expect(button('소리가 들려요').disabled).toBe(true)
    Object.assign(mocks.audio, { playing: true, activeSrc: '/other.wav' }); render()
    expect(button('소리가 들려요').disabled).toBe(true)
    mocks.audio.activeSrc = sample; render()
    expect(button('소리가 들려요').disabled).toBe(false)
    expect(button('소리가 들려요').getAttribute('aria-pressed')).toBe('false')
    click('소리가 들려요')
    expect(button('소리가 들려요').getAttribute('aria-pressed')).toBe('true')
  })

  it('stops audio before starting one recording and prevents duplicate requests while permission is pending', () => {
    open(); click('녹음하기')
    expect(mocks.audio.stop).toHaveBeenCalledOnce()
    expect(mocks.voice.start).toHaveBeenCalledOnce()
    expect(mocks.audio.stop.mock.invocationCallOrder[0]).toBeLessThan(mocks.voice.start.mock.invocationCallOrder[0])
    mocks.voice.status = 'requesting'; render()
    expect(button('마이크 허용 기다리는 중').disabled).toBe(true)
    expect(button('안내 소리 듣기').disabled).toBe(true)
    click('마이크 허용 기다리는 중')
    expect(mocks.voice.start).toHaveBeenCalledOnce()
    click('녹음 취소')
    expect(mocks.voice.cancel).toHaveBeenCalledOnce()
    expect(host.textContent).toContain('취소해도 학습할 수 있어요')
  })

  it('allows stopping a recording without confusing it with confirmation', () => {
    open(); mocks.voice.status = 'recording'; render()
    click('녹음 멈추기')
    expect(mocks.voice.stopRecording).toHaveBeenCalledOnce()
    expect(host.textContent).not.toContain('보호자가 목소리를 직접 확인했어요')
  })

  it('keeps installation accessible after microphone failure and offers a retry without requiring it', () => {
    open(); mocks.voice.status = 'unavailable'; mocks.voice.unavailableReason = 'permission'; render()
    expect(host.textContent).toContain('사이트 마이크 권한을 확인한 뒤 다시 눌러 주세요')
    expect(host.textContent).toContain('마이크 없이도 듣기 활동을 할 수 있어요')
    expect(button('녹음하기').disabled).toBe(false)
    click('Android · Chrome')
    expect(host.textContent).toContain('Chrome의 메뉴를 눌러요')
    expect(mocks.voice.start).not.toHaveBeenCalled()
  })

  it('distinguishes unsupported recording from permissions and still offers listening and installation', () => {
    open(); mocks.voice.status = 'unavailable'; mocks.voice.unavailableReason = 'unsupported'; render()
    expect(host.textContent).toContain('이 브라우저는 녹음 기능을 제공하지 않아요')
    expect(host.textContent).not.toContain('사이트 마이크 권한을 확인한 뒤')
    expect(button('안내 소리 듣기').disabled).toBe(false)
    expect(button('Android · Chrome').disabled).toBe(false)
  })

  it('requires playback of the recording URL and manual confirmation, then resets on a new recording request', () => {
    open(); Object.assign(mocks.voice, { status: 'ready', recording: 'blob:local-check' }); render()
    click('녹음 다시 듣기')
    expect(mocks.audio.play).toHaveBeenCalledWith('blob:local-check')
    expect(host.textContent).not.toContain('내 목소리가 들려요')
    Object.assign(mocks.audio, { playing: true, activeSrc: sample }); render()
    expect(host.textContent).not.toContain('내 목소리가 들려요')
    mocks.audio.activeSrc = 'blob:local-check'; render()
    expect(button('내 목소리가 들려요').getAttribute('aria-pressed')).toBe('false')
    click('내 목소리가 들려요')
    expect(host.textContent).toContain('보호자가 목소리를 직접 확인했어요')
    click('다시 녹음하기')
    expect(host.textContent).not.toContain('보호자가 목소리를 직접 확인했어요')
    expect(mocks.voice.start).toHaveBeenCalledOnce()
  })

  it('unmounts both device hooks on collapse and resets confirmations on reopening', () => {
    open(); Object.assign(mocks.audio, { playing: true, activeSrc: sample }); render(); click('소리가 들려요')
    click('패드 준비 확인')
    expect(host.querySelector('#play-device-checks')).toBeNull()
    expect(mocks.audioUnmounted).toHaveBeenCalledOnce()
    expect(mocks.voiceUnmounted).toHaveBeenCalledOnce()
    expect(removeListener).toHaveBeenCalledWith('change', listener)
    Object.assign(mocks.audio, { playing: false, activeSrc: null }); open()
    expect(button('소리가 들려요').disabled).toBe(true)
    expect(button('소리가 들려요').getAttribute('aria-pressed')).toBe('false')
    expect(mocks.voice.start).not.toHaveBeenCalled()
  })

  it('switches installation instructions and reacts to standalone display mode', () => {
    open()
    expect(host.textContent).toContain('Safari의 공유를 눌러요')
    expect(button('iPad · Safari').getAttribute('aria-pressed')).toBe('true')
    click('Android · Chrome')
    expect(button('Android · Chrome').getAttribute('aria-pressed')).toBe('true')
    expect(host.textContent).toContain('설치 및 바로가기 만들기를 골라요')
    expect(host.textContent).toContain('설치한 뒤에도 인터넷 연결이 필요합니다')
    act(() => { standalone = true; listener?.() })
    expect(host.textContent).toContain('지금 everyEn Play을 앱 화면으로 사용하고 있어요')
    expect(host.querySelector('[aria-label="설치할 기기"]')).toBeNull()
  })

  it('recognizes iOS standalone and shows audio recovery independently', () => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
    mocks.audio.failed = true; open()
    expect(host.textContent).toContain('지금 everyEn Play을 앱 화면으로 사용하고 있어요')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('소리를 재생하지 못했어요')
    expect(button('안내 소리 듣기').disabled).toBe(false)
    expect(mocks.voice.start).not.toHaveBeenCalled()
  })
})
