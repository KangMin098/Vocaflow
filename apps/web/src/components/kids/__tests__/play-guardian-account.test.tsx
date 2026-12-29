// apps/web/src/components/kids/__tests__/play-guardian-account.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayGuardianAccount } from '../PlayGuardianAccount'
import { playDeletionDraft, PLAY_PASSWORD_PATH } from '../guardian-account'
import { PRIVACY_CONTACT_EMAIL } from '@/lib/legal/contacts'
import { kidsPropsValid } from '@/lib/analytics/events'
const mocks = vi.hoisted(() => ({ signout: vi.fn(), track: vi.fn() }))
vi.mock('@/hooks/useAuth', () => ({ signOut: mocks.signout }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/lib/play-port/guardian-grant', () => ({ dropGuardianGrant: vi.fn(async () => undefined) }))
const voiceDelete = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('@/lib/play-guardian/voice-lock', async original => ({ ...(await original<typeof import('@/lib/play-guardian/voice-lock')>()), deleteAllDeviceVoices: voiceDelete }))
import { deviceVoicesLocked, unlockDeviceVoices } from '@/lib/play-guardian/voice-lock'
let host: HTMLDivElement, root: Root
beforeEach(() => { vi.clearAllMocks(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); host = document.createElement('div'); document.body.append(host); root = createRoot(host); mocks.signout.mockResolvedValue({ ok: true }) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function render(signedIn = true) { await act(async () => root.render(<PlayGuardianAccount signedIn={signedIn} />)) }
async function check(index = 0) { await act(async () => host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')[index].click()) }
async function scope(value: string) { await act(async () => { const select = host.querySelector('select')!; select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })) }) }
/** R64 검수 02 — 로그아웃 전에 기기 목소리를 남겨 잠글지 지울지 고른다. */
async function voices(index: 0 | 1 = 0) { await act(async () => host.querySelectorAll<HTMLInputElement>('input[name=play-signout-voices]')[index].click()) }
async function logout() { await act(async () => [...host.querySelectorAll('button')].find(button => /로그아웃/.test(button.textContent ?? ''))!.click()) }
describe('guardian account links and honest request states', () => {
  it('uses the published privacy contact and a minimal encoded draft', () => {
    for (const value of ['child', 'account'] as const) {
      const draft = playDeletionDraft(value), url = new URL(draft.mailto)
      expect(url.protocol).toBe('mailto:'); expect(url.pathname).toBe(PRIVACY_CONTACT_EMAIL)
      expect(url.searchParams.get('body')).toBe(draft.body); expect(url.searchParams.get('subject')).toBe(draft.subject)
      expect(draft.body).not.toMatch(/childId|guardianId|token|password/); expect(draft.body).toContain('접수되거나 기록이 삭제되지는 않습니다')
    }
    expect(() => playDeletionDraft('other' as never)).toThrow()
  })
  it('provides sign-in/signup return links without private controls for a signed-out guardian', async () => {
    await render(false); expect(host.querySelector('a[href="/login?next=%2Feveryen%2Fplay"]')).not.toBeNull(); expect(host.querySelector('a[href="/signup?next=%2Feveryen%2Fplay"]')).not.toBeNull()
    expect(host.querySelector('select')).toBeNull(); expect(host.querySelector(`a[href="${PLAY_PASSWORD_PATH}"]`)).toBeNull(); expect(mocks.signout).not.toHaveBeenCalled()
  })
  it('requires a target and guardian acknowledgment before exposing any mail action; a target change resets it', async () => {
    await render(); expect(host.querySelector('a[href^="mailto:"]')).toBeNull(); await scope('child'); expect(host.querySelector('a[href^="mailto:"]')).toBeNull(); await check()
    expect(host.querySelector('a[href^="mailto:"]')?.getAttribute('href')).toBe(playDeletionDraft('child').mailto)
    await scope('account'); expect(host.querySelector('a[href^="mailto:"]')).toBeNull(); expect(host.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(false)
    expect(mocks.signout).not.toHaveBeenCalled(); expect(host.textContent).not.toContain('접수 완료')
  })
  it('cannot sign out without acknowledgment and guards same-frame duplicate clicks', async () => {
    let resolve!: (value: { ok: boolean }) => void; mocks.signout.mockImplementation(() => new Promise(done => { resolve = done }))
    await render(); await logout(); expect(mocks.signout).not.toHaveBeenCalled(); await check(); await logout(); expect(mocks.signout).not.toHaveBeenCalled(); await voices(0)
    const button = [...host.querySelectorAll('button')].find(button => button.textContent === '로그아웃')!
    await act(async () => { button.click(); button.click() }); expect(mocks.signout).toHaveBeenCalledTimes(1); expect(mocks.signout).toHaveBeenCalledWith('/everyen/play')
    await act(async () => resolve({ ok: false })); expect(host.querySelector('[role=alert]')?.textContent).toContain('아직 로그인된 상태')
    mocks.signout.mockResolvedValue({ ok: true }); await logout(); expect(mocks.signout).toHaveBeenCalledTimes(2)
  })
  it('recovers from thrown signout failures and keeps device storage intact', async () => {
    localStorage.setItem('guardian-test-device-record', 'retained'); mocks.signout.mockRejectedValue(new Error('network'))
    await render(); await voices(0); await check(); await logout(); expect(host.querySelector('[role=alert]')).not.toBeNull(); expect(localStorage.getItem('guardian-test-device-record')).toBe('retained'); localStorage.removeItem('guardian-test-device-record')
  })
  it('keep locks the device voices before sign-out; delete removes them instead (R64 02)', async () => {
    unlockDeviceVoices(); await render(); await voices(0); await check(); await logout()
    expect(deviceVoicesLocked()).toBe(true); expect(voiceDelete).not.toHaveBeenCalled()
    unlockDeviceVoices(); await act(async () => root.unmount()); root = createRoot(host); await render(); await voices(1); await check(); await logout()
    expect(voiceDelete).toHaveBeenCalledTimes(1); expect(deviceVoicesLocked()).toBe(false)
  })
  it('includes only a closed account action in analytics', async () => {
    await render(); await act(async () => host.querySelector('a')!.click())
    for (const [event] of mocks.track.mock.calls) { expect(event).toEqual({ name: 'kids_action', props: { action: 'guardian_account', activity: 'none' } }); expect(kidsPropsValid(event.name, event.props)).toBe(true) }
    expect(kidsPropsValid('kids_action', { action: 'guardian_account', activity: 'none', scope: 'account' })).toBe(false)
  })
})
