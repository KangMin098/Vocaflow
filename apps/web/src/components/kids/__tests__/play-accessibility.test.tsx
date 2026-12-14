// apps/web/src/components/kids/__tests__/play-accessibility.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayAccessibilityProvider, PLAY_HAND_KEY } from '../PlayAccessibility'
import { PlayAccessibilitySettings } from '../PlayAccessibilitySettings'
import { MOTION_STORAGE_KEY } from '@/components/layout/DevicePreferences'
const mocks = vi.hoisted(() => ({ track: vi.fn(), osReduced: false }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/hooks/useReduceMotion', () => ({ useReduceMotion: () => mocks.osReduced }))
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.restoreAllMocks(); mocks.track.mockClear(); mocks.osReduced = false; localStorage.clear(); document.documentElement.removeAttribute('data-reduced-motion'); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); localStorage.clear(); document.documentElement.removeAttribute('data-reduced-motion'); delete (window as unknown as SpeechWindow).webkitSpeechRecognition })
type SpeechWindow = { webkitSpeechRecognition?: unknown }
/** 기기 안 인식을 아는 인식기 흉내 — available()/install() 은 정적, processLocally 는 프로토타입 속성 */
function fakeRecognition(initial: string, opts: { install?: boolean } = {}) {
  const state = { status: initial, installs: [] as unknown[], made: 0, finish: null as null | ((value: unknown) => void), fail: null as null | ((error: unknown) => void) }
  class Fake {
    static available() { return Promise.resolve(state.status) }
    get processLocally() { return true }
    set processLocally(_on: boolean) { /* 흉내 */ }
    constructor() { state.made += 1 }
    start() {} stop() {} abort() {}
  }
  if (opts.install !== false) Object.assign(Fake, { install: (options: unknown) => { state.installs.push(options); return new Promise((resolve, reject) => { state.finish = resolve; state.fail = reject }) } })
  ;(window as unknown as SpeechWindow).webkitSpeechRecognition = Fake
  return state
}
const voiceNote = () => host.querySelector('[data-voice-on-device]')
async function render(key = 'mount', probe = true) { await act(async () => root.render(<PlayAccessibilityProvider key={key}><PlayAccessibilitySettings /><div lang="en">S · sun · moon</div></PlayAccessibilityProvider>))
  await act(async () => { const details = host.querySelector('details')!; details.open = true; details.dispatchEvent(new Event('toggle')) })
  // 기기 안 인식 확인은 보호자가 「이 기기에서 확인」을 누를 때만 일어난다
  if (probe) await act(async () => { [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.includes('이 기기에서 확인'))!.click() }) }
function button(text: string) { return [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.includes(text))! }
async function click(text: string) { await act(async () => button(text).click()) }
function hand() { return host.querySelector('.play-accessibility-scope')?.getAttribute('data-play-hand') }
describe('Play guardian device accessibility', () => {
  it('starts right-handed and restores only a validated device preference', async () => {
    await render(); expect(hand()).toBe('right'); expect(button('오른손 가까이').getAttribute('aria-pressed')).toBe('true')
    expect(button('왼손 가까이').disabled).toBe(false)
    localStorage.setItem(PLAY_HAND_KEY, 'left'); await render('reopen'); expect(hand()).toBe('left')
    localStorage.setItem(PLAY_HAND_KEY, 'private invalid text'); await render('invalid'); expect(hand()).toBe('right')
    expect(host.textContent).not.toContain('private invalid text')
  })
  it('persists a hand change across reopening without reflecting letters or recording learning data', async () => {
    await render(); await click('왼손 가까이'); expect(localStorage.getItem(PLAY_HAND_KEY)).toBe('left')
    await render('another-profile'); expect(hand()).toBe('left'); expect(host.querySelector('[lang=en]')?.textContent).toBe('S · sun · moon')
    expect(localStorage.length).toBe(1)
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'guardian_accessibility', activity: 'none' } })
  })
  it('applies the hand for this session and exposes a storage failure without claiming it was saved', async () => {
    await render(); vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('denied') })
    await click('왼손 가까이'); expect(hand()).toBe('left')
    expect(host.querySelector('[role=alert]')?.textContent).toContain('저장하지 못했어요')
    expect(host.querySelector('[role=status]')).toBeNull()
  })
  it('uses a safe default when reading device storage is blocked', async () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('denied') })
    await render(); expect(hand()).toBe('right'); expect(button('왼손 가까이').disabled).toBe(false)
  })
  it('syncs hand preferences from another tab and ignores unrelated storage', async () => {
    await render(); localStorage.setItem(PLAY_HAND_KEY, 'left')
    await act(async () => window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }))); expect(hand()).toBe('right')
    await act(async () => window.dispatchEvent(new StorageEvent('storage', { key: PLAY_HAND_KEY }))); expect(hand()).toBe('left')
  })
  it('reuses the shared motion preference and supports returning to the system setting', async () => {
    await render(); await click('움직임 더 줄이기')
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('on')
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe('on')
    expect(button('움직임 더 줄이기').getAttribute('aria-pressed')).toBe('true')
    await render('reopen'); expect(button('움직임 더 줄이기').getAttribute('aria-pressed')).toBe('true')
    await click('기기 설정 따르기'); expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBeNull()
    expect(button('기기 설정 따르기').getAttribute('aria-pressed')).toBe('true')
  })
  it('keeps OS reduction visible and never offers to override it', async () => {
    mocks.osReduced = true; await render()
    expect(host.textContent).toContain('이동·회전·확대를 줄이고')
    expect(host.textContent).toContain('everyEn 화면에 함께 적용')
    expect(host.textContent).not.toContain('움직임 켜기')
  })
  it('retains the applied motion choice when persistent storage fails', async () => {
    await render(); vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('denied') })
    await click('움직임 더 줄이기')
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('on')
    expect(button('움직임 더 줄이기').getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('[role=alert]')?.textContent).toContain('지금 화면에는 적용')
  })
  it('keeps voice commands off until a guardian turns them on, and explains where the voice goes', async () => {
    await render()
    const talk = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="말로 부르기 선택"] button')].find(item => item.textContent === label)!
    expect(talk('끄기').getAttribute('aria-pressed')).toBe('true')
    expect(localStorage.getItem('everyen-play-voice-commands')).toBeNull()
    expect(host.textContent).toContain('이 기기 안에서만')
    expect(host.textContent).not.toContain('브라우저 회사 서버')
    // 이 시험 환경에는 기기 안 인식(SpeechRecognition.available)이 없다 — 보호자에게 못 쓰는 이유를 한 줄로 알린다.
    expect(host.querySelector('[data-voice-on-device=unavailable]')?.textContent).toContain('기기 안에서 처리하지 못해')
    await act(async () => talk('켜기').click())
    expect(localStorage.getItem('everyen-play-voice-commands')).toBe('on')
    await render('reopen'); expect(talk('켜기').getAttribute('aria-pressed')).toBe('true')
    await act(async () => talk('끄기').click()); expect(localStorage.getItem('everyen-play-voice-commands')).toBe('off')
  })
  it('never asks the browser for on-device recognition on mount or open — only when the guardian presses the check button', async () => {
    const speech = fakeRecognition('available'); const spy = vi.fn(() => Promise.resolve(speech.status))
    Object.assign((window as unknown as { webkitSpeechRecognition: object }).webkitSpeechRecognition, { available: spy })
    await render('closed', false)
    // 펼쳐도 부르지 않는다(Chromium 렌더러 중단 회피)
    expect(spy).not.toHaveBeenCalled(); expect(voiceNote()).toBeNull()
    expect(host.querySelector('[data-voice-probe-note=unchecked]')?.textContent).toContain('이 기기에서 확인')
    const probe = button('이 기기에서 확인')
    expect(probe.type).toBe('button'); expect(probe.closest('.play-accessibility-options')).not.toBeNull()
    await act(async () => probe.click())
    expect(spy).toHaveBeenCalledTimes(1); expect(voiceNote()?.getAttribute('data-voice-on-device')).toBe('available')
    expect(host.querySelector('[data-voice-probe-note]')).toBeNull()
  })
  it('shows the on-device state the browser reports, without offering a download when the pack is ready or arriving', async () => {
    fakeRecognition('available'); await render()
    expect(voiceNote()?.getAttribute('data-voice-on-device')).toBe('available')
    expect(voiceNote()?.textContent).toBe('이 기기 안에서 인식해요.')
    expect(host.textContent).not.toContain('받았어요')
    expect(button('받기')).toBeUndefined()
    fakeRecognition('downloading'); await render('downloading')
    expect(voiceNote()?.getAttribute('data-voice-on-device')).toBe('downloading')
    expect(voiceNote()?.textContent).toContain('받는 중이에요')
    expect(button('받기')).toBeUndefined()
  })
  it('lets a guardian download the English pack from a click and claims success only after the browser confirms it', async () => {
    const speech = fakeRecognition('downloadable'); await render()
    expect(voiceNote()?.getAttribute('data-voice-on-device')).toBe('downloadable')
    expect(voiceNote()?.textContent).toContain('약 60MB')
    expect(host.querySelector('[data-voice-on-device=unavailable]')).toBeNull()
    await act(async () => {
      button('받기').click()
      // 클릭 처리 안에서 곧바로 install 을 불러야 브라우저가 내려받기를 허락한다
      expect(speech.installs).toEqual([{ langs: ['en-US'], processLocally: true }])
    })
    expect(button('받는 중').disabled).toBe(true)
    expect(host.textContent).toContain('받고 있어요')
    expect(host.textContent).not.toContain('받았어요')
    speech.status = 'available'
    await act(async () => speech.finish?.(true))
    expect(voiceNote()?.getAttribute('data-voice-on-device')).toBe('available')
    expect(voiceNote()?.getAttribute('role')).toBe('status')
    expect(voiceNote()?.textContent).toContain('받았어요')
    expect(host.querySelector('[data-voice-pack=failed]')).toBeNull()
    // 마이크(인식기)는 만들지 않는다
    expect(speech.made).toBe(0)
  })
  it('never claims success when the download fails, is refused, or does not leave the pack available', async () => {
    const speech = fakeRecognition('downloadable'); await render()
    await act(async () => button('받기').click())
    await act(async () => speech.finish?.(false))
    expect(host.textContent).not.toContain('받았어요')
    expect(host.querySelector('[data-voice-pack=failed]')?.getAttribute('role')).toBe('alert')
    expect(button('받기').disabled).toBe(false)
    await act(async () => button('받기').click())
    await act(async () => speech.fail?.(new DOMException('no gesture', 'NotAllowedError')))
    expect(host.textContent).not.toContain('받았어요')
    expect(host.querySelector('[data-voice-pack=failed]')).not.toBeNull()
    // 브라우저가 true 라고 해도 다시 확인한 상태가 'available' 이 아니면 받았다고 말하지 않는다
    await act(async () => button('받기').click())
    await act(async () => speech.finish?.(true))
    expect(host.textContent).not.toContain('받았어요')
    expect(host.querySelector('[data-voice-pack=failed]')).not.toBeNull()
    expect(speech.installs).toHaveLength(3)
  })
  it('offers no download button when the browser cannot install language packs', async () => {
    const speech = fakeRecognition('downloadable', { install: false }); await render()
    expect(voiceNote()?.getAttribute('data-voice-on-device')).toBe('downloadable')
    expect(voiceNote()?.textContent).toContain('아직 없어')
    expect(button('받기')).toBeUndefined()
    expect(speech.installs).toHaveLength(0)
  })
})
