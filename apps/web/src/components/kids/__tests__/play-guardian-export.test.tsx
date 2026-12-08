// apps/web/src/components/kids/__tests__/play-guardian-export.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayGuardianExport } from '../PlayGuardianExport'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
let root: Root, host: HTMLDivElement
const fetcher = vi.fn(), clicked = vi.fn(), revoke = vi.fn()
beforeEach(() => {
  vi.useFakeTimers(); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); vi.stubGlobal('fetch', fetcher)
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test'); vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revoke)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(clicked)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.runAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks() })
const render = (id = 'child-1') => act(() => root.render(<PlayGuardianExport childId={id} />))
const click = async () => act(async () => { host.querySelector('button')!.click() })
describe('guardian record download', () => {
  it('starts collapsed and explains scope, sensitive data and local exclusions', () => {
    render(); expect(host.querySelector('details')?.open).toBe(false)
    expect(host.textContent).toContain('전체 기간'); expect(host.textContent).toContain('녹음'); expect(host.textContent).toContain('안전하게 보관')
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('downloads once and releases the blob URL after Safari navigation', async () => {
    fetcher.mockResolvedValueOnce(new Response('{}', { headers: { 'content-type': 'application/json' } }))
    render(); await click()
    expect(fetcher.mock.calls[0][0]).toBe('/everyen/play/records?childId=child-1')
    expect(fetcher.mock.calls[0][1].cache).toBe('no-store'); expect(clicked).toHaveBeenCalledTimes(1)
    expect(host.querySelector('[role=status]')?.textContent).toContain('다운로드 목록')
    expect(revoke).not.toHaveBeenCalled(); vi.runAllTimers(); expect(revoke).toHaveBeenCalledWith('blob:test')
  })
  it.each([401, 403, 503])('does not download error responses (%s) and permits retry', async status => {
    fetcher.mockResolvedValueOnce(new Response('{}', { status, headers: { 'content-type': 'application/json' } }))
    render(); await click(); expect(clicked).not.toHaveBeenCalled(); expect(host.querySelector('[role=alert]')).not.toBeNull()
    expect(host.querySelector('button')?.disabled).toBe(false)
  })
  it('rejects login HTML even when HTTP status is 200', async () => {
    fetcher.mockResolvedValueOnce(new Response('<html/>', { headers: { 'content-type': 'text/html' } }))
    render(); await click(); expect(clicked).not.toHaveBeenCalled(); expect(host.querySelector('[role=alert]')).not.toBeNull()
  })
  it('aborts a previous child request and suppresses its late file', async () => {
    let finish!: (response: Response) => void
    fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve }))
    render(); await click(); const signal = fetcher.mock.calls[0][1].signal
    expect(host.querySelector('button')?.disabled).toBe(true)
    render('child-2'); expect(signal.aborted).toBe(true)
    await act(async () => { finish(new Response('{}', { headers: { 'content-type': 'application/json' } })) })
    expect(clicked).not.toHaveBeenCalled(); expect(host.querySelector('[role=status]')).toBeNull()
  })
})
