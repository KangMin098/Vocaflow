// apps/web/src/components/kids/__tests__/guardian-lock-r64.test.tsx
// @vitest-environment happy-dom
// R64 검수 01·02·09·10 — 화면 쪽: 보호자 재확인 전에는 보호자 내용이 그려지지 않는다 · 로그아웃 뒤 기기 목소리 잠금 ·
// 계정을 바꿔도 다른 아이 ID 의 녹음을 열지 않는다 · 운영에서 /dev 와 실험 주소 설정이 막힌다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayGuardianReauth, type GuardianReauthPort } from '../PlayGuardianReauth'
import { PlayLocalRecordingsProvider, playLocalRecordingStore, usePlayLocalRecordings, type PlayLocalRecordingRecord, type PlayLocalRecordingStore } from '../PlayLocalRecordings'
import { praiseStore } from '../PlayPraiseVoice'
import { DEVICE_VOICE_DATABASES, deleteAllDeviceVoices, deviceVoicesLocked, lockDeviceVoices, unlockDeviceVoices } from '@/lib/play-guardian/voice-lock'
import { resolveArt } from '@/lib/play-device/art-mode'
import { resolveGameArt } from '@/components/kids/papercut/game-art/switch'
import { experimentalOverridesAllowed } from '@/lib/play-device/experimental-overrides'
import { devSurfaceAllowed } from '@/app/dev/dev-surface'

vi.mock('@/app/kids/_data/output-confirmation-actions', () => ({ confirmPlayOutput: vi.fn(), playOutputConfirmed: vi.fn(async () => false) }))
const notFound = vi.hoisted(() => vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }))
vi.mock('next/navigation', () => ({ notFound }))

let root: Root, host: HTMLDivElement
beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); host = document.createElement('div'); document.body.append(host); root = createRoot(host); window.localStorage.clear() })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllEnvs() })

describe('guardian re-authentication gate (01)', () => {
  function port(active: boolean, open: GuardianReauthPort['open'] = async () => ({ ok: false, reason: 'wrong_password' })): GuardianReauthPort { return { active: vi.fn(async () => active), open: vi.fn(open), drop: vi.fn(async () => undefined) } }
  it('does not render guardian settings/export/recordings until the server confirms a grant', async () => {
    const p = port(false)
    await act(async () => root.render(<PlayGuardianReauth port={p}><p data-testid="secret">limits export voices</p></PlayGuardianReauth>))
    expect(host.querySelector('[data-testid="secret"]')).toBeNull()
    expect(host.querySelector('input[type="password"]')).not.toBeNull()
  })
  it('wrong password keeps it shut; right password opens it and unlocks the device voices', async () => {
    lockDeviceVoices()
    let right = false
    const p = port(false, async () => (right ? { ok: true, expiresAt: Math.floor(Date.now() / 1000) + 600 } : { ok: false, reason: 'wrong_password' }))
    await act(async () => root.render(<PlayGuardianReauth port={p}><p data-testid="secret">x</p></PlayGuardianReauth>))
    const input = host.querySelector('input[type="password"]') as HTMLInputElement
    const type = async (value: string) => act(async () => { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })) })
    await type('nope'); await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(host.querySelector('[data-testid="secret"]')).toBeNull(); expect(host.querySelector('[role="alert"]')?.textContent).toContain('비밀번호')
    expect(deviceVoicesLocked()).toBe(true)
    right = true; await type('right'); await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(host.querySelector('[data-testid="secret"]')).not.toBeNull()
    expect(deviceVoicesLocked()).toBe(false)
  })
  it('an existing live grant opens without asking; closing drops the grant', async () => {
    const p = port(true)
    await act(async () => root.render(<PlayGuardianReauth port={p}><p data-testid="secret">x</p></PlayGuardianReauth>))
    expect(host.querySelector('[data-testid="secret"]')).not.toBeNull()
    act(() => root.unmount()); root = createRoot(host)
    expect(p.drop).toHaveBeenCalled()
  })
})

describe('device voices after logout (02) and shared-device account switch', () => {
  it('locked store reads nothing and refuses writes for both recordings and praise', async () => {
    lockDeviceVoices()
    expect(await playLocalRecordingStore.read('child-a')).toBeNull()
    await expect(playLocalRecordingStore.write({ childId: 'child-a', enabled: true, clips: [] })).rejects.toThrow('device_voices_locked')
    expect(await praiseStore.read('child-a')).toBeNull()
    await expect(praiseStore.write({ childId: 'child-a', createdAt: 1, blob: new Blob(['x'], { type: 'audio/mp4' }) })).rejects.toThrow()
    await expect(praiseStore.remove('child-a')).rejects.toThrow()
  })
  it('delete choice removes both device voice databases and clears the lock', async () => {
    lockDeviceVoices()
    const deleted: string[] = []
    const factory = { deleteDatabase: (name: string) => { deleted.push(name); const request = {} as IDBOpenDBRequest; queueMicrotask(() => request.onsuccess?.({} as Event)); return request } }
    await deleteAllDeviceVoices(factory)
    expect(deleted).toEqual([...DEVICE_VOICE_DATABASES]); expect(deviceVoicesLocked()).toBe(false)
  })
  it('after an account switch the provider only ever reads the newly selected child id, and re-reads once unlocked', async () => {
    const blob = new Blob(['voice of child a'], { type: 'audio/mp4' })
    const data = new Map<string, PlayLocalRecordingRecord>([['child-a', { childId: 'child-a', enabled: true, clips: [{ id: 'c1', createdAt: 1, blob }] }]])
    const read = vi.fn(async (id: string) => (deviceVoicesLocked() ? null : data.get(id) ?? null))
    const store: PlayLocalRecordingStore = { read, write: vi.fn(async () => undefined) }
    let seen: ReturnType<typeof usePlayLocalRecordings> = null
    function Harness() { seen = usePlayLocalRecordings(); return null }
    // 계정 B 로 바꾸면 화면이 고르는 아이는 B 계정 목록의 ID 뿐 — A 아이 ID 는 읽지 않는다.
    await act(async () => root.render(<PlayLocalRecordingsProvider childId="child-b" store={store}><Harness /></PlayLocalRecordingsProvider>))
    expect(read.mock.calls.map(call => call[0])).toEqual(['child-b']); expect(seen!.clips).toHaveLength(0)
    // 같은 아이라도 잠긴 동안은 비어 있고, 보호자 재확인으로 풀리면 다시 읽는다.
    lockDeviceVoices()
    await act(async () => root.render(<PlayLocalRecordingsProvider childId="child-a" store={store}><Harness /></PlayLocalRecordingsProvider>))
    expect(seen!.clips).toHaveLength(0)
    await act(async () => { unlockDeviceVoices() })
    expect(seen!.clips).toHaveLength(1)
  })
})

describe('production blocks (09 · 10)', () => {
  it('/dev surface is refused in production and its layout calls notFound', async () => {
    expect(devSurfaceAllowed({ NODE_ENV: 'production' })).toBe(false)
    expect(devSurfaceAllowed({ NODE_ENV: 'development' })).toBe(true)
    vi.stubEnv('NODE_ENV', 'production')
    const { default: DevLayout } = await import('@/app/dev/layout')
    expect(() => DevLayout({ children: null })).toThrow('NEXT_NOT_FOUND')
  })
  it('experimental URL and stored overrides are ignored in production', () => {
    expect(experimentalOverridesAllowed({ NODE_ENV: 'production' })).toBe(false)
    const stored = new Map<string, string>([['everyen-play-art', 'papercut'], ['everyen-play-gameart', 'on']])
    const storage = { getItem: (k: string) => stored.get(k) ?? null, setItem: vi.fn(), removeItem: vi.fn() }
    expect(resolveArt('?play_art=papercut', storage, 'classic', false)).toBe('classic')
    expect(resolveArt('', storage, 'classic', false)).toBe('classic')
    expect(resolveGameArt('?play_gameart=on', storage, false, false)).toBe(false)
    expect(resolveGameArt('', storage, false, false)).toBe(false)
    expect(storage.setItem).not.toHaveBeenCalled()
    // 개발에서는 그대로 바뀐다.
    expect(resolveArt('?play_art=papercut', storage, 'classic', true)).toBe('papercut')
  })
})
