// apps/web/src/app/admin/play/__tests__/story-asset-intake.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
import { PlayStoryAssetIntake } from '../PlayStoryAssetIntake'
import { storyBriefFromExisting } from '@/lib/play-factory/story-model'
import { PLAY_SNACK_STORY } from '@/lib/play-content/stories'

const fetchMock = vi.fn(), downloads = vi.fn(), blobs = vi.fn()
const hash = 'b'.repeat(64)
const request = { schemaVersion: 1, kind: 'play_picture_story_request', state: 'requested', brief_sha256: hash, brief: storyBriefFromExisting(PLAY_SNACK_STORY) }
const receipt = { state: 'awaiting_review', brief_sha256: hash, image: { sha256: 'image' }, audio: Array.from({ length: 4 }, () => ({ sha256: 'audio' })) }
let host: HTMLDivElement, root: Root, mounted: boolean
beforeEach(() => {
  vi.clearAllMocks(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(URL, 'createObjectURL').mockImplementation(blobs.mockReturnValue('blob:receipt'))
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { downloads(this.download) })
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ receipt, replayed: false }) })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host); mounted = true
  act(() => root.render(<PlayStoryAssetIntake />))
})
afterEach(() => { if (mounted) act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function input(label: string) { return host.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)! }
function upload(label: string, file: File | { size: number; text: () => Promise<string> }) {
  const node = input(label); Object.defineProperty(node, 'files', { configurable: true, value: [file] }); node.dispatchEvent(new Event('change', { bubbles: true }))
}
function text(label: string, value: string) { const node = input(label); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) }
function button(label: string) { const node = [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent === label); if (!node) throw new Error(label); return node }
const status = () => host.querySelector('[role="status"]')!.textContent
async function importRequest(value = request) { await act(async () => upload('입고 제작 요청 JSON', { size: 1000, text: async () => JSON.stringify(value) })) }
async function ready() {
  await importRequest()
  act(() => {
    upload('입고 그림', new File(['image'], 'story.webp', { type: 'image/webp' })); text('그림 원천', 'Owned Pip reference, Codex generated atlas')
    for (let index = 1; index <= 4; index++) { upload(`${index}장면 입고 음원`, new File(['RIFF'], `scene-${index}.wav`, { type: 'audio/wav' })); text(`${index}장면 영어 음성`, 'Microsoft David - English (United States)') }
  })
}
async function submit() { await act(async () => button('미디어 입고·검수 대기').click()) }
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }

describe('private story media intake', () => {
  it('starts collapsed and requires a production request before sending files', async () => {
    expect(host.querySelector('details')?.open).toBe(false); expect(host.querySelectorAll('input[type="file"]')).toHaveLength(6)
    await submit(); expect(status()).toContain('먼저 불러오세요'); expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects oversized, unapproved and malformed request imports before intake', async () => {
    const read = vi.fn()
    await act(async () => upload('입고 제작 요청 JSON', { size: 100001, text: read }))
    expect(status()).toContain('100KB'); expect(read).not.toHaveBeenCalled()
    await importRequest({ ...request, state: 'published' }); expect(status()).toContain('제작 요청 파일')
    await act(async () => upload('입고 제작 요청 JSON', { size: 2, text: async () => '[]' }))
    expect(status()).toContain('JSON'); expect(fetchMock).not.toHaveBeenCalled()
  })
  it('requires actual image, source, four WAV files and English voice metadata', async () => {
    await importRequest(); await submit(); expect(status()).toContain('PNG 또는 WebP')
    act(() => upload('입고 그림', new File(['image'], 'story.webp'))); await submit(); expect(status()).toContain('원천')
    act(() => text('그림 원천', 'Owned original')); await submit(); expect(status()).toContain('WAV')
    act(() => { for (let index = 1; index <= 4; index++) upload(`${index}장면 입고 음원`, new File(['audio'], `${index}.wav`)) })
    await submit(); expect(status()).toContain('영어 음성'); expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects oversized images and WAV files before contacting the server', async () => {
    await ready()
    const image = new File(['image'], 'large.webp'); Object.defineProperty(image, 'size', { value: 12 * 1024 * 1024 + 1 })
    act(() => upload('입고 그림', image)); await submit(); expect(status()).toContain('12MiB')
    act(() => upload('입고 그림', new File(['image'], 'story.png')))
    const audio = new File(['audio'], 'large.wav'); Object.defineProperty(audio, 'size', { value: 4 * 1024 * 1024 + 1 })
    act(() => upload('1장면 입고 음원', audio)); await submit(); expect(status()).toContain('4MiB')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('rejects a renamed unsupported file extension before intake', async () => {
    await ready(); act(() => upload('입고 그림', new File(['image'], 'story.svg', { type: 'image/png' })))
    await submit(); expect(status()).toContain('PNG 또는 WebP'); expect(fetchMock).not.toHaveBeenCalled()
  })
  it('sends exact multipart fields with canonical captions and does not publicly preview or automatically download', async () => {
    await ready(); await submit()
    const [url, options] = fetchMock.mock.calls[0]; expect(url).toBe('/api/admin/play/story-assets'); expect(options.headers).toBeUndefined()
    const form = options.body as FormData
    expect([...form.keys()]).toEqual(['request', 'metadata', 'image', 'audio-1', 'audio-2', 'audio-3', 'audio-4'])
    expect(JSON.parse(form.get('request') as string)).toEqual(request)
    expect(JSON.parse(form.get('metadata') as string)).toEqual({ image: { provenance: 'codex_image_generation', source: 'Owned Pip reference, Codex generated atlas' }, audio: ['Bread. Cup.', 'Milk. Cup.', 'Bread. Family.', 'Happy. Family.'].map((transcript, index) => ({ sceneId: `pip-snack-scene-${index + 1}`, transcript, voice: 'Microsoft David - English (United States)' })) })
    expect((form.get('image') as File).name).toBe('story.webp')
    expect(status()).toContain('입고·검수대기')
    expect(host.querySelector('img,audio')).toBeNull(); expect(downloads).not.toHaveBeenCalled()
  })
  it('downloads a receipt only on demand and clears it when source metadata changes', async () => {
    await ready(); await submit(); act(() => button('입고 영수증 내려받기').click())
    expect(downloads).toHaveBeenCalledWith('pip-snack-r1-intake.json')
    expect(JSON.parse(await (blobs.mock.calls[0][0] as Blob).text())).toEqual({ receipt, replayed: false })
    act(() => text('그림 원천', 'Updated source'))
    expect(host.querySelector('[aria-label="입고 명세 SHA-256"]')).toBeNull()
    expect([...host.querySelectorAll('button')].some(item => item.textContent === '입고 영수증 내려받기')).toBe(false)
  })
  it('blocks duplicate same-batch submissions and disables all fields until response', async () => {
    await ready(); const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => { button('미디어 입고·검수 대기').click(); button('미디어 입고·검수 대기').click() })
    expect(fetchMock).toHaveBeenCalledOnce(); expect(host.querySelector('fieldset')?.disabled).toBe(true)
    await act(async () => pending.resolve({ ok: true, json: async () => ({ receipt, replayed: true }) }))
    expect(status()).toContain('같은 입고 기록'); expect(host.querySelector('fieldset')?.disabled).toBe(false)
  })
  it('surfaces server validation failure and allows retry without a false receipt', async () => {
    await ready(); fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: '음원 실제 바이트가 올바르지 않습니다.' }) })
    await submit(); expect(status()).toContain('실제 바이트'); expect(host.querySelector('[aria-label="입고 명세 SHA-256"]')).toBeNull()
    await submit(); expect(fetchMock).toHaveBeenCalledTimes(2); expect(status()).toContain('검수대기')
  })
  it('aborts on unmount and ignores a late receipt', async () => {
    await ready(); const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => button('미디어 입고·검수 대기').click()); const signal = fetchMock.mock.calls[0][1].signal as AbortSignal
    act(() => root.unmount()); mounted = false; expect(signal.aborted).toBe(true)
    await act(async () => pending.resolve({ ok: true, json: async () => ({ receipt, replayed: false }) }))
    expect(downloads).not.toHaveBeenCalled()
  })
  it('ignores an older file import after a newer request is loaded', async () => {
    const pending = deferred<string>()
    act(() => upload('입고 제작 요청 JSON', { size: 100, text: () => pending.promise })); await importRequest()
    await act(async () => pending.resolve(JSON.stringify({ ...request, brief: { ...request.brief, title: 'Old request' } })))
    expect(host.textContent).toContain(PLAY_SNACK_STORY.title); expect(host.textContent).not.toContain('Old request')
  })
  it('does not accept a published or malformed receipt as intake success', async () => {
    await ready(); fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ receipt: { ...receipt, state: 'published' }, replayed: false }) })
    await submit(); expect(status()).toContain('영수증을 확인하지 못했습니다'); expect(host.querySelector('[aria-label="입고 명세 SHA-256"]')).toBeNull()
  })
})
