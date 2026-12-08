// apps/web/src/components/kids/__tests__/play-guardian-worksheets.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayWorksheetState } from '@/app/kids/_data/worksheets-server'
import { PlayGuardianWorksheets } from '../PlayGuardianWorksheets'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const unit = { id: 'worksheet-one', title: '해와 달을 만나요', unitId: 'sky-things', unitRevision: '1', artifactRevision: 'artifact-1', pages: 2 as const, parentGuide: ['그림을 가리키며 소리를 들어요.', '아이가 고른 그림을 함께 말해요.'] }
const ready = (): PlayWorksheetState => ({ available: true, units: [unit] })
let host: HTMLDivElement, root: Root
const browserSettings = (window as unknown as { happyDOM: { settings: { navigation: { disableChildFrameNavigation: boolean } } } }).happyDOM.settings
let iframeLoadingDisabled: boolean
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  iframeLoadingDisabled = browserSettings.navigation.disableChildFrameNavigation; browserSettings.navigation.disableChildFrameNavigation = true
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.open = true })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.open = false })
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); browserSettings.navigation.disableChildFrameNavigation = iframeLoadingDisabled; vi.restoreAllMocks(); vi.useRealTimers() })
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
async function click(selector: string) { await act(async () => host.querySelector<HTMLButtonElement>(selector)!.click()) }
async function open() { await click('.play-worksheet-list li button') }
function completeFrame(valid = true, print: () => void = vi.fn()) {
  const frame = host.querySelector('iframe')!
  Object.defineProperty(frame, 'contentDocument', { configurable: true, value: { URL: 'http://localhost/everyen/play/worksheets/worksheet-one', documentElement: { scrollHeight: 2300, dataset: { playWorksheetId: valid ? unit.id : 'unauthorized', playWorksheetRevision: unit.artifactRevision } }, querySelectorAll: () => ['1', '2'].map(page => ({ getAttribute: () => page })) } })
  Object.defineProperty(frame, 'contentWindow', { configurable: true, value: { focus: vi.fn(), print } })
  return frame
}
function deferred<T>() { let resolve!: (value: T) => void, reject!: (error: Error) => void; const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail }); return { promise, resolve, reject } }

describe('guardian worksheet list and printable preview', () => {
  it('starts folded and distinguishes an unknown list from a known empty result', async () => {
    await render(<PlayGuardianWorksheets childId="child-a" />)
    expect(host.querySelector('details')!.open).toBe(false)
    expect(host.querySelector('summary')!.textContent).not.toContain('0개')
    expect(host.textContent).toContain('목록을 불러오지 못했어요')
    await render(<PlayGuardianWorksheets childId="child-a" state={{ available: true, units: [] }} />)
    expect(host.querySelector('summary')!.textContent).toContain('0개')
    expect(host.textContent).toContain('아직 준비된 워크시트가 없어요')
  })
  it('uses the authenticated local route with an encoded child, never scripts or a PDF label', async () => {
    await render(<PlayGuardianWorksheets childId="child & one" state={ready()} />)
    await open()
    const frame = host.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBe('/everyen/play/worksheets/worksheet-one?childId=child+%26+one')
    expect(frame.getAttribute('sandbox')).toBe('allow-same-origin allow-modals')
    expect(frame.getAttribute('sandbox')).not.toContain('allow-scripts')
    expect(host.querySelector<HTMLButtonElement>('.play-worksheet-preview footer button')!.disabled).toBe(true)
    expect(host.querySelector('.play-worksheet-preview a')).toBeNull()
    expect(host.textContent).toContain('HTML이며 PDF가 아니에요')
  })
  it('enables print and HTML download only for the matching two-page artifact', async () => {
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} />)
    await open()
    const print = vi.fn(), frame = completeFrame(true, print)
    await act(async () => frame.dispatchEvent(new Event('load')))
    const button = host.querySelector<HTMLButtonElement>('.play-worksheet-preview footer button')!
    expect(button.disabled).toBe(false)
    await act(async () => button.click()); expect(print).toHaveBeenCalledOnce()
    const download = host.querySelector<HTMLAnchorElement>('.play-worksheet-preview footer a')!
    expect(download.textContent).toContain('HTML 파일 내려받기')
    expect(download.getAttribute('href')).toContain('childId=child-a&download=1')
    expect(download.download).toBe('worksheet-one.html')
  })
  it('fails closed on a login/error HTML document and retries with a fresh iframe', async () => {
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} />)
    await open()
    const first = completeFrame(false)
    await act(async () => first.dispatchEvent(new Event('load')))
    expect(host.textContent).toContain('워크시트를 열지 못했어요')
    expect(host.querySelector<HTMLDivElement>('.play-worksheet-viewport')!.hidden).toBe(true)
    expect(host.querySelector<HTMLButtonElement>('.play-worksheet-preview footer button')!.disabled).toBe(true)
    await click('.play-worksheet-preview [role=alert] button')
    expect(host.querySelector('iframe')).not.toBe(first)
    await act(async () => completeFrame().dispatchEvent(new Event('load')))
    expect(host.querySelector<HTMLButtonElement>('.play-worksheet-preview footer button')!.disabled).toBe(false)
  })
  it('times out a stalled document without enabling print', async () => {
    vi.useFakeTimers()
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} />); await open()
    await act(async () => { vi.advanceTimersByTime(20_000) })
    expect(host.textContent).toContain('워크시트를 열지 못했어요')
    expect(host.querySelector<HTMLButtonElement>('.play-worksheet-preview footer button')!.disabled).toBe(true)
  })
  it.each(['revision', 'missing_page', 'duplicate_page'])('rejects a mismatched artifact contract: %s', async mismatch => {
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} />); await open()
    const frame = completeFrame()
    const document = frame.contentDocument!
    if (mismatch === 'revision') document.documentElement.dataset.playWorksheetRevision = 'other-revision'
    else Object.defineProperty(document, 'querySelectorAll', { value: () => (mismatch === 'missing_page' ? ['1'] : ['1', '1']).map(page => ({ getAttribute: () => page })) })
    await act(async () => frame.dispatchEvent(new Event('load')))
    expect(host.querySelector<HTMLButtonElement>('.play-worksheet-preview footer button')!.disabled).toBe(true)
    expect(host.querySelector('.play-worksheet-preview a')).toBeNull()
  })
  it('shows a print capability failure without claiming printing completed', async () => {
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} />); await open()
    await act(async () => completeFrame(true, vi.fn(() => { throw new Error('Unavailable print API') })).dispatchEvent(new Event('load')))
    await click('.play-worksheet-preview footer button')
    expect(host.textContent).toContain('이 브라우저에서 인쇄창을 열지 못했어요')
    expect(host.querySelector('.play-worksheet-preview a')).not.toBeNull()
  })
  it('closes with Escape and returns focus to the worksheet opener', async () => {
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} />)
    const opener = host.querySelector<HTMLButtonElement>('.play-worksheet-list li button')!
    await open()
    await act(async () => host.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })))
    expect(host.querySelector('dialog')).toBeNull(); expect(document.activeElement).toBe(opener)
  })
  it('deduplicates reloads, retains a previous list after failure and then accepts retry', async () => {
    const pending = deferred<PlayWorksheetState>(), reload = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ available: true, units: [] })
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} onReload={reload} />)
    await act(async () => { host.querySelector<HTMLButtonElement>('.play-worksheet-reload')!.click(); host.querySelector<HTMLButtonElement>('.play-worksheet-reload')!.click() })
    expect(reload).toHaveBeenCalledOnce()
    await act(async () => pending.reject(new Error('Local reload failure')))
    expect(host.textContent).toContain('아래는 이전에 불러온 자료예요')
    expect(host.querySelectorAll('.play-worksheet-list li')).toHaveLength(1)
    await click('.play-worksheet-reload')
    expect(reload).toHaveBeenCalledTimes(2)
    expect(host.textContent).toContain('아직 준비된 워크시트가 없어요')
  })
  it('never installs an old child reload response after switching profiles', async () => {
    const pending = deferred<PlayWorksheetState>()
    await render(<PlayGuardianWorksheets childId="child-a" state={ready()} onReload={() => pending.promise} />)
    await click('.play-worksheet-reload')
    await render(<PlayGuardianWorksheets childId="child-b" state={{ available: true, units: [] }} />)
    await act(async () => pending.resolve(ready()))
    expect(host.querySelectorAll('.play-worksheet-list li')).toHaveLength(0)
    expect(host.textContent).not.toContain(unit.title)
  })
})
