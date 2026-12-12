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
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); localStorage.clear(); document.documentElement.removeAttribute('data-reduced-motion') })
async function render(key = 'mount') { await act(async () => root.render(<PlayAccessibilityProvider key={key}><PlayAccessibilitySettings /><div lang="en">S · sun · moon</div></PlayAccessibilityProvider>)) }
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
    expect(host.textContent).toContain('브라우저 회사 서버')
    await act(async () => talk('켜기').click())
    expect(localStorage.getItem('everyen-play-voice-commands')).toBe('on')
    await render('reopen'); expect(talk('켜기').getAttribute('aria-pressed')).toBe('true')
    await act(async () => talk('끄기').click()); expect(localStorage.getItem('everyen-play-voice-commands')).toBe('off')
  })
})
