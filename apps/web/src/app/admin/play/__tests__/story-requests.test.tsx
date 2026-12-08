// apps/web/src/app/admin/play/__tests__/story-requests.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayStoryRequests } from '../PlayStoryRequests'
import { PLAY_SNACK_STORY } from '@/lib/play-content/stories'
import { storyBriefFromExisting } from '@/lib/play-factory/story-model'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
const fetchMock = vi.fn(), objectUrl = vi.fn(), anchorClick = vi.fn()
const hash = 'a'.repeat(64)
const artifact = { kind: 'play_picture_story_request', state: 'requested', brief_sha256: hash }
let host: HTMLDivElement, root: Root, mounted: boolean
beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(URL, 'createObjectURL').mockImplementation(objectUrl.mockReturnValue('blob:story-request'))
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { anchorClick(this.download) })
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ request: artifact }) })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host); mounted = true
  act(() => root.render(<PlayStoryRequests />))
})
afterEach(() => {
  if (mounted) act(() => root.unmount())
  host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals()
})
function button(name: string) {
  const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent === name)
  if (!found) throw new Error(`Missing button ${name}`)
  return found
}
function prefill() { act(() => { const select = host.querySelector('select')!; select.value = PLAY_SNACK_STORY.id; select.dispatchEvent(new Event('change', { bubbles: true })) }) }
async function request() { await act(async () => { button('관문 검사·제작 요청 내려받기').click() }) }
function upload(file: { size: number; text: () => Promise<string> }) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(input, 'files', { configurable: true, value: [file] })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}
const status = () => host.querySelector('[role="status"]')!.textContent
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }
function editTitle(value: string) {
  const input = [...host.querySelectorAll<HTMLInputElement>('input')].find(item => item.parentElement?.textContent === '제목')!
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('admin story request form', () => {
  it('starts with four empty scene controls and validates locally before any API or download', async () => {
    expect(host.querySelectorAll('textarea')).toHaveLength(4)
    await request()
    expect(status()).toContain('확인하세요')
    act(() => button('명세 내려받기').click())
    expect(fetchMock).not.toHaveBeenCalled(); expect(objectUrl).not.toHaveBeenCalled()
  })
  it('prefills all four descriptions and word pairs from an existing story without modifying it', () => {
    const before = JSON.stringify(PLAY_SNACK_STORY); prefill()
    expect([...host.querySelectorAll('textarea')].map(item => item.value)).toEqual(PLAY_SNACK_STORY.scenes.map(scene => scene.description))
    expect([...host.querySelectorAll<HTMLInputElement>('[aria-label$="장면 낱말"]')].map(item => item.value)).toEqual(['bread,cup', 'milk,cup', 'bread,family', 'happy,family'])
    expect(JSON.stringify(PLAY_SNACK_STORY)).toBe(before)
  })
  it('downloads a local brief with an explicit unapproved, unsaved status and no server request', async () => {
    prefill(); act(() => button('명세 내려받기').click())
    expect(anchorClick).toHaveBeenCalledWith('pip-snack-r1-brief.json')
    const blob = objectUrl.mock.calls[0][0] as Blob
    const data = JSON.parse(await blob.text())
    expect(data).toEqual({ schemaVersion: 1, kind: 'play_picture_story_brief', brief: storyBriefFromExisting(PLAY_SNACK_STORY) })
    expect(status()).toContain('서버 저장이나 낱말 관문 통과가 아닙니다')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('sends only a parsed story brief and downloads a checked request with SHA after server validation', async () => {
    prefill(); await request()
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/admin/play'); expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ action: 'story_request', brief: storyBriefFromExisting(PLAY_SNACK_STORY) })
    expect(options.signal).toBeInstanceOf(AbortSignal)
    expect(anchorClick).toHaveBeenCalledWith('pip-snack-r1-request.json')
    expect(host.querySelector('[aria-label="제작 명세 SHA-256"]')?.textContent).toContain(hash)
    expect(status()).toContain('검수·발행은 아직')
  })
  it('blocks same-batch duplicate requests and disables the complete editable fieldset while pending', async () => {
    const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise); prefill()
    act(() => { button('관문 검사·제작 요청 내려받기').click(); button('관문 검사·제작 요청 내려받기').click() })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(host.querySelector('fieldset')?.disabled).toBe(true)
    expect(status()).toContain('안전 낱말을 확인')
    await act(async () => pending.resolve({ ok: true, json: async () => ({ request: artifact }) }))
    expect(host.querySelector('fieldset')?.disabled).toBe(false)
    expect(anchorClick).toHaveBeenCalledOnce()
  })
  it('surfaces a rejected word gate and permits a successful retry', async () => {
    prefill(); fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'kid_safe 판정이 필요합니다.' }) })
    await request(); expect(status()).toContain('kid_safe'); expect(objectUrl).not.toHaveBeenCalled()
    expect(host.querySelector('fieldset')?.disabled).toBe(false)
    await request(); expect(fetchMock).toHaveBeenCalledTimes(2); expect(anchorClick).toHaveBeenCalledOnce()
  })
  it('clears the previous server SHA when the brief changes', async () => {
    prefill(); await request(); expect(host.querySelector('[aria-label="제작 명세 SHA-256"]')).not.toBeNull()
    act(() => editTitle('새 제목'))
    expect(host.querySelector('[aria-label="제작 명세 SHA-256"]')).toBeNull()
    expect(status()).toBe('')
  })
  it('aborts the pending request on unmount and never downloads a late response', async () => {
    const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise); prefill()
    act(() => button('관문 검사·제작 요청 내려받기').click())
    const signal = fetchMock.mock.calls[0][1].signal as AbortSignal
    act(() => root.unmount()); mounted = false
    expect(signal.aborted).toBe(true)
    await act(async () => pending.resolve({ ok: true, json: async () => ({ request: artifact }) }))
    expect(objectUrl).not.toHaveBeenCalled()
  })
  it.each([{ kind: 'other', schemaVersion: 1 }, { kind: 'play_picture_story_brief', schemaVersion: 1, brief: {} }])('rejects an invalid imported document %#', async data => {
    await act(async () => upload({ size: 500, text: async () => JSON.stringify(data) }))
    expect(status()).toMatch(/필요합니다|확인하세요/)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects oversized imports without reading their bytes', async () => {
    const text = vi.fn()
    await act(async () => upload({ size: 100001, text }))
    expect(status()).toContain('100KB'); expect(text).not.toHaveBeenCalled()
  })
  it('imports a valid file without inheriting its prior approval claim', async () => {
    const brief = storyBriefFromExisting(PLAY_SNACK_STORY)
    await act(async () => upload({ size: 500, text: async () => JSON.stringify({ schemaVersion: 1, kind: 'play_picture_story_request', brief, brief_sha256: hash, state: 'approved' }) }))
    expect(host.querySelector('textarea')?.value).toBe(brief.scenes[0].description)
    expect(status()).toContain('다시 확인')
    expect(host.querySelector('[aria-label="제작 명세 SHA-256"]')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('ignores a slow import after the user selects another current brief', async () => {
    const pending = deferred<string>()
    act(() => upload({ size: 500, text: () => pending.promise })); prefill()
    const old = { ...storyBriefFromExisting(PLAY_SNACK_STORY), title: '오래된 파일' }
    await act(async () => pending.resolve(JSON.stringify({ schemaVersion: 1, kind: 'play_picture_story_brief', brief: old })))
    act(() => button('명세 내려받기').click())
    const downloaded = JSON.parse(await (objectUrl.mock.calls[0][0] as Blob).text())
    expect(downloaded.brief.title).toBe(PLAY_SNACK_STORY.title)
  })
  it('rejects malformed server artifacts without displaying a successful SHA or downloading', async () => {
    prefill(); fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ request: { ...artifact, state: 'published' } }) })
    await request(); expect(status()).toContain('응답을 확인하지 못했습니다')
    expect(objectUrl).not.toHaveBeenCalled(); expect(host.querySelector('[aria-label="제작 명세 SHA-256"]')).toBeNull()
  })
})
