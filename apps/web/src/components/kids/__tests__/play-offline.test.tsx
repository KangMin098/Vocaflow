// apps/web/src/components/kids/__tests__/play-offline.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
import { PlayOfflineClient, PlayOfflinePreparationPanel } from '../PlayOffline'
import type { OfflineSession } from '../offline/storage'
import { OfflineSyncConflict } from '../offline/storage'
import { kidsPropsValid } from '@/lib/analytics/events'
const mocks = vi.hoisted(() => ({ has: vi.fn(), unlock: vi.fn(), create: vi.fn(), replace: vi.fn(), append: vi.fn(), sync: vi.fn(), pending: vi.fn(), fresh: vi.fn(), cache: vi.fn(), register: vi.fn(), archive: vi.fn(), clear: vi.fn(), play: vi.fn(), stop: vi.fn(), props: vi.fn() }))
vi.mock('../offline/storage', async importOriginal => ({ ...await importOriginal<typeof import('../offline/storage')>(), hasOfflineSession: mocks.has, unlockOfflineSession: mocks.unlock, createOfflineSession: mocks.create, replaceOfflineSession: mocks.replace, appendOfflineAttempt: mocks.append, syncOfflineSession: mocks.sync, pendingOfflineAttempts: mocks.pending, assertOfflineFresh: mocks.fresh, archiveOfflineConflict: mocks.archive, clearOfflineSession: mocks.clear, guardedOfflineStore: () => ({}) }))
vi.mock('../offline/cache', () => ({ prepareOfflineCache: mocks.cache, registerOfflineWorker: mocks.register, offlineAudioUrls: async () => ({}) }))
vi.mock('../offline/audio', () => ({ offlineAudioSupported: () => true, prepareOfflineAudio: async () => ({ play: mocks.play, stop: mocks.stop, close: vi.fn() }) }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ play: mocks.play, stop: mocks.stop, retry: mocks.play, failed: false, activeSrc: null }) }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../Activities', () => ({ KidsActivityView: (props: { onComplete: (attempt: unknown) => Promise<void> }) => { mocks.props(props); return <button aria-label="mock finish" onClick={() => void props.onComplete({ activityId: KIDS_COURSES[0].activities[0].id, kind: 'listen', assisted: false, firstCorrect: true, firstResponse: ['sun'] }).catch(() => {})}/> } }))
const course = KIDS_COURSES[0]
function session(): OfflineSession { return { preparation: { version: 1, guardianId: 'parent', childId: 'child', preparedAt: '2026-12-08T03:00:00Z', serverDate: '2026-12-08', current: { course, initialIndex: 0 }, next: null, assets: [] }, attempts: [], acknowledged: [], revision: 'r1', key: {} as CryptoKey, salt: 'salt' } }
let host: HTMLDivElement, root: Root
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-08T03:00:00Z'))
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  mocks.has.mockResolvedValue(false); mocks.unlock.mockResolvedValue(session()); mocks.pending.mockImplementation((s: OfflineSession) => s.attempts.filter(a => !s.acknowledged.includes(a.index))); mocks.fresh.mockImplementation(() => {}); mocks.cache.mockResolvedValue({ files: 1, bytes: 1 }); mocks.register.mockResolvedValue({}); mocks.create.mockResolvedValue(session()); mocks.play.mockResolvedValue(undefined)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(session().preparation), { headers: { 'Content-Type': 'application/json' } })))
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })
async function render(parent = false) { await act(async () => root.render(parent ? <PlayOfflinePreparationPanel childId="child" /> : <PlayOfflineClient />)) }
async function input(label: string, value: string) { const node = [...host.querySelectorAll('label')].find(l => l.textContent === label)?.querySelector('input'); if (!node) throw new Error(label); await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) }) }
async function click(label: string) { const node = [...host.querySelectorAll('button')].find(b => b.textContent === label || b.getAttribute('aria-label') === label); if (!node) throw new Error(label); await act(async () => node.click()) }
async function unlock() { await input('이 기기 암호', 'password-123'); await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))) }
async function prepare() { await input('이 기기 암호 (8자 이상)', 'password-123'); await act(async () => host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click()); await click('이 기기에 준비하기') }
describe('offline UI persistence boundaries', () => {
  it('limits offline telemetry to closed enums without identities, answers or passwords', () => {
    expect(kidsPropsValid('kids_viewed', { surface: 'offline' })).toBe(true)
    for (const action of ['offline_prepare', 'offline_unlock', 'offline_sync']) {
      expect(kidsPropsValid('kids_action', { action, activity: 'none' })).toBe(true)
      for (const field of ['guardianId', 'childId', 'password', 'firstResponse']) expect(kidsPropsValid('kids_action', { action, activity: 'none', [field]: 'private' })).toBe(false)
    }
  })
  it('waits for durable storage before advancing and keeps the same activity after failure', async () => {
    await render(); await unlock(); await click('Start')
    let reject!: (error: Error) => void; mocks.append.mockImplementation(() => new Promise((_resolve, fail) => { reject = fail }))
    await click('mock finish'); expect(host.querySelector('[data-offline-index]')?.getAttribute('data-offline-index')).toBe('0')
    await act(async () => reject(new Error('quota')))
    expect(host.textContent).toContain('We could not save that'); expect(host.querySelector('[data-offline-index]')?.getAttribute('data-offline-index')).toBe('0')
    const next = session(); next.attempts = [{ index: 1, attempt: { activityId: course.activities[0].id, kind: 'listen', assisted: false, firstCorrect: true, firstResponse: ['sun'] } }]; mocks.append.mockResolvedValue(next)
    await click('mock finish'); expect(host.querySelector('[data-offline-index]')?.getAttribute('data-offline-index')).toBe('1'); expect(mocks.append.mock.calls[0][2]).toEqual(mocks.append.mock.calls[1][2])
  })
  it('does not save an old child preparation after the panel unmounts', async () => {
    let resolve!: () => void; mocks.cache.mockImplementation(() => new Promise<void>(done => { resolve = done }))
    await render(true); await prepare(); await act(async () => root.render(<div>다른 아이</div>)); await act(async () => resolve())
    expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.replace).not.toHaveBeenCalled()
  })
  it('does not replace a pending response queue', async () => {
    mocks.has.mockResolvedValue(true); const pending = session(); pending.attempts = [{ index: 1, attempt: { activityId: course.activities[0].id, kind: 'listen', firstCorrect: false, assisted: false } }]; mocks.unlock.mockResolvedValue(pending)
    await render(true); await prepare(); expect(mocks.cache).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled(); expect(host.textContent).toContain('아직 보내지 않은 응답')
  })
  it('retains server conflicts and offers password-confirmed archive recovery', async () => {
    const pending = session(); pending.attempts = [{ index: 1, attempt: { activityId: course.activities[0].id, kind: 'listen', firstCorrect: false, assisted: false } }]; mocks.unlock.mockResolvedValue(pending); mocks.sync.mockRejectedValue(new OfflineSyncConflict('conflict'))
    await render(); await unlock(); await click('Send saved answers'); expect(mocks.archive).not.toHaveBeenCalled(); expect(host.textContent).toContain('다른 기기와 응답 충돌')
    await input('자료 관리 암호', 'password-123'); await act(async () => host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click()); await click('충돌 응답 보관하고 다시 준비')
    expect(mocks.archive).toHaveBeenCalledWith(pending); expect(host.querySelector('h2')?.textContent).toBe('연결 없이 이어하기')
  })
  it('R9: the child course screen shows no Korean outside the folded guardian panels', async () => {
    const hangul = /[가-힣]/, guardian = '.play-offline-device-settings'
    const korean = () => [...host.querySelectorAll('*')].filter(el => !el.closest(guardian)).flatMap(el => [...el.childNodes].filter(n => n.nodeType === 3 && hangul.test(n.textContent ?? '')).map(n => n.textContent).concat(['aria-label', 'title'].map(name => el.getAttribute(name) ?? '').filter(v => hangul.test(v))))
    await render(); await unlock(); expect(host.querySelector('[data-offline-index]')).not.toBeNull(); expect(korean()).toEqual([])
    await click('Start'); expect(korean()).toEqual([])
    mocks.append.mockRejectedValue(new Error('quota')); await click('mock finish'); expect(host.textContent).toContain('We could not save that'); expect(korean()).toEqual([])
  })
  it('permits pending sync after expiration but cannot begin another activity', async () => {
    mocks.fresh.mockImplementation(() => { throw new Error('expired') }); await render(); await unlock(); expect(host.querySelector('[aria-label="Start"]')).toBeNull(); expect(mocks.append).not.toHaveBeenCalled()
  })
})
