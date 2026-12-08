// apps/web/src/app/admin/play/story-preview/__tests__/publication.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { PlayStoryPublication } from '../PlayStoryPublication'

const locator = { id: 'pip-snack', revision: 2, briefHash: 'a'.repeat(64) }
const publicationHash = 'e'.repeat(64)
const ready = {
  receiptHash: 'b'.repeat(64), reviewSetHash: 'c'.repeat(64),
  previews: [{ previewHash: '9'.repeat(64), orientation: 'landscape' }, { previewHash: '8'.repeat(64), orientation: 'portrait' }, { previewHash: '7'.repeat(64), orientation: 'landscape' }],
  orientations: { landscape: true, portrait: true }, publication: null, withdrawal: null,
}
const published = { ...ready, publication: { publicationHash }, replayed: false }
const fetchMock = vi.fn()
let host: HTMLDivElement, root: Root, mounted: boolean
beforeEach(() => {
  vi.clearAllMocks(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockResolvedValue({ ok: true, json: async () => ready })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host); mounted = true
  act(() => root.render(<PlayStoryPublication locator={locator} />))
})
afterEach(() => { if (mounted) act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function button(label: string) {
  const value = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === label)
  if (!value) throw new Error(`Missing ${label}`)
  return value
}
async function click(label: string) { await act(async () => button(label).click()) }
const status = () => host.querySelector('[role="status"]')?.textContent
const publish = () => button('현재 개정 로컬 발행')
const withdraw = () => button('이 발행의 학습자 제공 중지')
async function read() { await click('발행 관문과 현재 개정 읽기') }
async function confirm() { await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()) }
async function reason(value = '원화와 음원의 연결을 다시 확인하기 위해 제공을 중지합니다.') {
  act(() => {
    const node = host.querySelector('textarea')!
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(node, value)
    node.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }

describe('local story publication is pinned to current review and both preview orientations', () => {
  it('reads current pins only on request and still requires explicit publication confirmation', async () => {
    expect(fetchMock).not.toHaveBeenCalled(); expect(host.querySelector('fieldset')).toBeNull()
    await read()
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/admin/play/story-publication?id=${locator.id}&revision=2&briefHash=${locator.briefHash}`)
    expect(options.cache).toBe('no-store'); expect(options.signal).toBeInstanceOf(AbortSignal)
    expect(publish().disabled).toBe(true)
    await confirm(); expect(publish().disabled).toBe(false)
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it.each(['landscape', 'portrait'] as const)('keeps publish disabled when %s confirmation is missing even if hashes exist', async orientation => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...ready, orientations: { ...ready.orientations, [orientation]: false } }) })
    await read(); await confirm(); expect(publish().disabled).toBe(true)
    await click('현재 개정 로컬 발행'); expect(fetchMock).toHaveBeenCalledOnce()
  })

  it.each(['landscape', 'portrait'] as const)('requires a pinned %s preview hash in addition to an orientation boolean', async orientation => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...ready, previews: ready.previews.filter(item => item.orientation !== orientation) }) })
    await read(); await confirm(); expect(publish().disabled).toBe(true)
  })

  it('publishes exact current hashes without accepting a client-selected actor or public deployment', async () => {
    await read(); await confirm()
    fetchMock.mockResolvedValue({ ok: true, json: async () => published })
    await click('현재 개정 로컬 발행')
    const [url, options] = fetchMock.mock.calls[1]
    expect(url).toBe('/api/admin/play/story-publication'); expect(options.method).toBe('POST')
    expect(options.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(options.body)).toEqual({ ...locator, action: 'publish', receiptHash: ready.receiptHash, reviewSetHash: ready.reviewSetHash, previewHashes: { landscape: '7'.repeat(64), portrait: '8'.repeat(64) } })
    expect(host.textContent).toContain(publicationHash); expect(status()).toContain('로컬 발행 목록')
    expect(host.textContent).toContain('운영 배포를 자동으로 변경하지 않습니다')
  })

  it('keeps current guard failures visible without a false publication and retains confirmation for retry', async () => {
    await read(); await confirm()
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: '현재 낱말 적합성 관문을 통과하지 못했습니다.' }) })
    await click('현재 개정 로컬 발행')
    expect(status()).toContain('낱말 적합성 관문'); expect(host.textContent).not.toContain('발행 식별자 SHA-256')
    expect(host.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true)
    expect(publish().disabled).toBe(false)
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...published, replayed: true }) })
    await click('현재 개정 로컬 발행'); expect(status()).toContain('기존 발행을 확인')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('retains withdrawal access to an existing publication when current content gates fail', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ receiptHash: '', reviewSetHash: '', previews: [], orientations: { landscape: false, portrait: false }, publication: { publicationHash }, withdrawal: null, gateError: '현재 원화 바이트가 기존 영수증과 다릅니다.' }) })
    await read(); await confirm()
    expect(status()).toContain('원화 바이트'); expect(host.querySelector('[role="alert"]')?.textContent).toContain('기존 발행은 아래에서 제공 중지')
    expect(publish().disabled).toBe(true); expect(withdraw().disabled).toBe(true)
    await reason(); expect(withdraw().disabled).toBe(false)
  })

  it('requires a trimmed reason of at least twenty characters and withdraws the exact existing publication', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => published }); await read()
    expect(withdraw().disabled).toBe(true)
    await reason('  ' + 'a'.repeat(19) + '  '); expect(withdraw().disabled).toBe(true)
    await reason('  ' + 'a'.repeat(20) + '  '); expect(withdraw().disabled).toBe(false)
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ withdrawal: { reason: 'a'.repeat(20) }, replayed: false }) })
    await click('이 발행의 학습자 제공 중지')
    const [url, options] = fetchMock.mock.calls[1]
    expect(url).toBe('/api/admin/play/story-publication'); expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ ...locator, action: 'withdraw', publicationHash, reason: 'a'.repeat(20) })
    expect(status()).toContain('기록은 삭제하지 않습니다'); expect(host.textContent).toContain(publicationHash)
    expect(host.textContent).toContain('다시 제공하려면 새 제작 개정이 필요')
    expect([...host.querySelectorAll('button')].some(node => node.textContent === '현재 개정 로컬 발행')).toBe(false)
    expect([...host.querySelectorAll('button')].some(node => node.textContent === '이 발행의 학습자 제공 중지')).toBe(false)
  })

  it('preserves a withdrawal failure and reason instead of claiming the record was stopped', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => published }); await read(); await reason()
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: '현재 발행 식별자가 바뀌었습니다.' }) })
    await click('이 발행의 학습자 제공 중지')
    expect(status()).toContain('발행 식별자가 바뀌었습니다'); expect(host.querySelector('textarea')?.value).toContain('원화와 음원')
    expect(withdraw().disabled).toBe(false); expect(host.textContent).not.toContain('제공 중지됨')
  })

  it('does not report success for malformed publication or withdrawal responses', async () => {
    await read(); await confirm(); fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ready })
    await click('현재 개정 로컬 발행'); expect(status()).toContain('발행 기록을 확인하지 못했습니다')
    fetchMock.mockResolvedValue({ ok: true, json: async () => published }); await read(); await reason()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ withdrawal: {} }) })
    await click('이 발행의 학습자 제공 중지'); expect(status()).toContain('철회 기록을 확인하지 못했습니다')
    expect(host.textContent).not.toContain('제공 중지됨')
  })

  it('rejects malformed reads and clears a previously usable snapshot', async () => {
    await read(); await confirm(); expect(publish().disabled).toBe(false)
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ ...ready, receiptHash: 'stale' }) })
    await read(); expect(status()).toContain('발행 관문 응답을 확인하지 못했습니다'); expect(host.querySelector('fieldset')).toBeNull()
  })

  it('suppresses same-batch duplicate publication writes and disables the whole fieldset while pending', async () => {
    await read(); await confirm(); const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => { publish().click(); publish().click() })
    expect(fetchMock).toHaveBeenCalledTimes(2); expect(host.querySelector('fieldset')?.disabled).toBe(true)
    await act(async () => pending.resolve({ ok: true, json: async () => published }))
    expect(host.querySelector('fieldset')?.disabled).toBe(false); expect(status()).toContain('로컬 발행 목록')
  })

  it('aborts an in-flight publication on unmount and ignores its late success', async () => {
    await read(); await confirm(); const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => publish().click()); const signal = fetchMock.mock.calls[1][1].signal as AbortSignal
    act(() => root.unmount()); mounted = false; expect(signal.aborted).toBe(true)
    await act(async () => pending.resolve({ ok: true, json: async () => published }))
    expect(host.textContent).toBe(''); expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
