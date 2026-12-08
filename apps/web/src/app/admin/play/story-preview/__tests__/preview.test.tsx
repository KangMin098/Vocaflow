// apps/web/src/app/admin/play/story-preview/__tests__/preview.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayStoryAssetReceipt } from '@/lib/play-factory/story-assets'

const mocks = vi.hoisted(() => ({ start: vi.fn(), cancel: vi.fn(), stopRecording: vi.fn(), status: 'idle', recording: null as string | null }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('@/components/kids/useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: mocks.status, recording: mocks.recording, start: mocks.start, cancel: mocks.cancel, stopRecording: mocks.stopRecording }) }))
import { PlayStoryPreview } from '../PlayStoryPreview'

const receipt = JSON.parse(readFileSync('content/play-story-assets/pip-snack/r2/5639f1b3c5ad7c01d767148ba3fbcca98229cd14ba109a5c12f4dbf3b8c0d171/receipt.json', 'utf8')) as PlayStoryAssetReceipt
const locator = { id: receipt.request.brief.id, revision: receipt.request.brief.revision, briefHash: receipt.brief_sha256 }
const bundle = { receipt, receiptHash: 'a'.repeat(64), reviewSetHash: 'b'.repeat(64), orientations: { landscape: false, portrait: false }, previews: [] }
const fetchMock = vi.fn()
let host: HTMLDivElement, root: Root, mounted: boolean
let audios: ControlledAudio[]
class ControlledAudio {
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  pause = vi.fn()
  play = vi.fn().mockResolvedValue(undefined)
  constructor(readonly src: string) { audios.push(this) }
}
function size(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.status = 'idle'; mocks.recording = null; mocks.start.mockResolvedValue(undefined)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); audios = []; size(1024, 768)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  vi.stubGlobal('fetch', fetchMock); vi.stubGlobal('Audio', ControlledAudio)
  fetchMock.mockResolvedValue({ ok: true, json: async () => bundle })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host); mounted = true
  act(() => root.render(<PlayStoryPreview locator={locator} />))
})
afterEach(() => { if (mounted) act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function button(label: string) {
  const value = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.getAttribute('aria-label') === label || node.textContent === label)
  if (!value) throw new Error(`Missing button ${label}`)
  return value
}
async function click(label: string) { await act(async () => button(label).click()) }
const status = () => host.querySelector('[role="status"]')?.textContent
const progress = () => host.querySelector('[aria-label="이번 미리보기 진행"]')?.textContent
const saveButton = () => button('현재 방향의 미리보기 확인 저장')
async function load() { await click('현재 검수와 미리보기 기록 불러오기') }
async function open({ imageLoaded = true } = {}) {
  mocks.status = 'idle'; act(() => root.render(<PlayStoryPreview locator={locator} />)); await load(); await click('실제 이야기 미리보기 시작')
  if (imageLoaded) act(() => host.querySelector('img')!.dispatchEvent(new Event('load')))
}
async function end() { await act(async () => audios[audios.length - 1].onended?.()) }
async function finish({ repeat = true, endLast = true, imageLoaded = true, imageError = false } = {}) {
  await open({ imageLoaded }); await click(`${receipt.request.brief.title} 이야기 시작`); await end()
  for (let index = 1; index < 4; index++) { await click('다음 이야기 장면'); if (index < 3 || endLast) await end() }
  await click('장면을 따라 말하기')
  if (repeat) {
    await click('장면 속 낱말 내 목소리로 말하기')
    mocks.status = 'unavailable'; act(() => root.render(<PlayStoryPreview locator={locator} />))
    await click('마이크 없이 따라 말하기 확인')
  }
  if (imageError) act(() => host.querySelector('img')!.dispatchEvent(new Event('error')))
  await click('이야기 미리보기에서 작업대로 복귀')
}
async function notes(value = '실제 네 장면의 음원과 따라 말하기 및 복귀 동작을 확인했습니다.') {
  act(() => {
    const node = host.querySelector('textarea')!
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(node, value)
    node.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function attest() { await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()) }
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done }); return { promise, resolve } }

describe('private reviewed-story preview uses the real learner theater', () => {
  it('keeps the theater absent during a pending or rejected review load', async () => {
    const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => { button('현재 검수와 미리보기 기록 불러오기').click(); button('현재 검수와 미리보기 기록 불러오기').click() })
    expect(fetchMock).toHaveBeenCalledOnce(); expect(host.querySelector('[role="dialog"]')).toBeNull(); expect(host.querySelector('img')).toBeNull()
    await act(async () => pending.resolve({ ok: false, json: async () => ({ error: '독립 검수가 아직 대기 중입니다.' }) }))
    expect(status()).toContain('검수가 아직 대기'); expect(host.querySelector('img')).toBeNull()
    expect([...host.querySelectorAll('button')].some(node => node.textContent === '실제 이야기 미리보기 시작')).toBe(false)
  })

  it('rejects malformed current hashes instead of opening an unverified canvas', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...bundle, reviewSetHash: 'stale' }) })
    await load(); expect(status()).toContain('해시를 확인하지 못했습니다'); expect(host.querySelector('img')).toBeNull()
  })

  it('renders exact private atlas crops and four WAV URLs without manufacturing word audio', async () => {
    await open()
    const image = host.querySelector('img')!
    expect(image.getAttribute('src')).toContain(`/api/admin/play/story-review?id=${locator.id}&revision=${locator.revision}&briefHash=${locator.briefHash}&file=image`)
    expect(image.style.left).toBe('0%'); expect(image.style.top).toBe('0%'); expect(audios).toHaveLength(0)
    await click('낱말 자막과 함께 듣기')
    expect(host.querySelector('.play-story-captions')?.textContent).toBe(receipt.request.scenes[0].caption)
    expect(host.querySelector('.play-story-captions button')).toBeNull()
    await click(`${receipt.request.brief.title} 이야기 시작`)
    expect(audios[0].src).toContain('&file=scene-1'); expect(progress()).toContain('0/4')
    for (let index = 1; index < 4; index++) {
      await click('다음 이야기 장면')
      expect(audios[index].src).toContain(`&file=scene-${index + 1}`)
      expect(host.querySelector('img')?.getAttribute('alt')).toBe(receipt.request.scenes[index].description)
      expect(host.querySelector<HTMLImageElement>('img')?.style.left).toBe(`${-receipt.request.scenes[index].x * 100}%`)
      expect(host.querySelector<HTMLImageElement>('img')?.style.top).toBe(`${-receipt.request.scenes[index].y * 100}%`)
    }
    expect(progress()).toContain('0/4'); expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('requires all four audio ended events, repeat mode, return, notes, and explicit attestation before saving', async () => {
    await finish({ endLast: false }); await notes(); await attest()
    expect(progress()).toContain('3/4'); expect(saveButton().disabled).toBe(true)
    await finish({ repeat: false }); await notes(); await attest()
    expect(progress()).toContain('4/4'); expect(progress()).toContain('따라 말하기 대기'); expect(saveButton().disabled).toBe(true)
    await finish(); expect(saveButton().disabled).toBe(true)
    await notes('너무 짧음'); await attest(); expect(saveButton().disabled).toBe(true)
    await notes(); expect(saveButton().disabled).toBe(false)
    expect(fetchMock.mock.calls.every(([, init]) => init.method !== 'POST')).toBe(true)
  })

  it('saves only the current hashes, observed viewport and scene IDs as operator-declared confirmation', async () => {
    await finish(); await notes(); await attest()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ orientations: { landscape: true, portrait: false }, replayed: false }) })
    await click('현재 방향의 미리보기 확인 저장')
    const [url, init] = fetchMock.mock.calls.at(-1)!
    expect(url).toBe('/api/admin/play/story-preview'); expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ ...locator, receiptHash: bundle.receiptHash, reviewSetHash: bundle.reviewSetHash, orientation: 'landscape', engine: 'webkit', viewport: { width: 1024, height: 768 }, scenes: receipt.request.scenes.map(scene => scene.id), audio: receipt.request.scenes.map(scene => scene.id), repeat: true, returned: true, notes: '실제 네 장면의 음원과 따라 말하기 및 복귀 동작을 확인했습니다.' })
    expect(host.textContent).toContain('브라우저 자동 증명은 아닙니다'); expect(status()).toContain('학습자 연결은 아직')
    expect(host.querySelector('[aria-label="현재 방향별 확인"]')?.textContent).toContain('가로: 확인 기록 있음')
  })

  it('does not accept completed audio and repeat interaction before the actual image loads', async () => {
    await finish({ imageLoaded: false }); await notes(); await attest()
    expect(progress()).toContain('0/4'); expect(progress()).toContain('따라 말하기 확인')
    expect(saveButton().disabled).toBe(true)
    expect(fetchMock.mock.calls.some(([, init]) => init.method === 'POST')).toBe(false)
  })

  it('does not retroactively credit the first three scenes when the atlas loads only at the final scene', async () => {
    await open({ imageLoaded: false }); await click(`${receipt.request.brief.title} 이야기 시작`); await end()
    for (let index = 1; index < 3; index++) { await click('다음 이야기 장면'); await end() }
    expect(progress()).toContain('0/4')
    await click('다음 이야기 장면')
    act(() => host.querySelector('img')!.dispatchEvent(new Event('load')))
    await end(); expect(progress()).toContain('1/4')
    for (let index = 2; index >= 0; index--) {
      await click('이전 이야기 장면'); await end()
      expect(progress()).toContain(`${4 - index}/4`)
    }
    await click('장면을 따라 말하기'); await click('장면 속 낱말 내 목소리로 말하기')
    mocks.status = 'unavailable'; act(() => root.render(<PlayStoryPreview locator={locator} />))
    await click('마이크 없이 따라 말하기 확인'); await click('이야기 미리보기에서 작업대로 복귀')
    await notes(); await attest(); expect(saveButton().disabled).toBe(false)
  })

  it('clears completed audio evidence when the displayed image fails late', async () => {
    await finish({ imageError: true }); await notes(); await attest()
    expect(progress()).toContain('0/4'); expect(saveButton().disabled).toBe(true)
    expect(fetchMock.mock.calls.some(([, init]) => init.method === 'POST')).toBe(false)
  })

  it('invalidates a rotated run even if the viewport rotates back before return', async () => {
    await open(); await click(`${receipt.request.brief.title} 이야기 시작`); const audio = audios[0]
    act(() => { size(768, 1024); window.dispatchEvent(new Event('resize')); size(1024, 768); window.dispatchEvent(new Event('resize')) })
    expect(audio.pause).toHaveBeenCalled(); expect(audio.onended).toBeNull()
    expect(host.querySelector('.play-story-theater')).toBeNull(); expect(host.textContent).toContain('방향이 바뀌었습니다')
    await click('이야기 미리보기에서 작업대로 복귀'); await notes(); await attest()
    expect(saveButton().disabled).toBe(true)
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('이 실행은 저장할 수 없습니다')
  })

  it('preserves completed fields after save failure and permits a single retried confirmation', async () => {
    await finish(); await notes(); await attest()
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: '현재 검수 묶음이 바뀌었습니다.' }) })
    await click('현재 방향의 미리보기 확인 저장')
    expect(status()).toContain('검수 묶음이 바뀌었습니다'); expect(host.querySelector('textarea')?.value).toContain('실제 네 장면')
    expect(host.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true); expect(saveButton().disabled).toBe(false)
    const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => { saveButton().click(); saveButton().click() })
    expect(fetchMock.mock.calls.filter(([, init]) => init.method === 'POST')).toHaveLength(2)
    await act(async () => pending.resolve({ ok: true, json: async () => ({ orientations: { landscape: true, portrait: false }, replayed: true }) }))
    expect(status()).toContain('같은 확인 기록')
  })

  it('blocks outer exit and Escape in the same batch as microphone capture starts', async () => {
    await open(); await click('장면을 따라 말하기')
    act(() => { button('장면 속 낱말 내 목소리로 말하기').click(); button('이야기 미리보기에서 작업대로 복귀').click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    expect(mocks.start).toHaveBeenCalledOnce(); expect(host.querySelector('[role="dialog"]')).not.toBeNull()
    expect(button('이야기 미리보기에서 작업대로 복귀').disabled).toBe(true)
    expect(progress()).toContain('복귀 대기')
  })

  it('restores focus to the launch control when exiting the theater', async () => {
    await open(); await click('이야기 미리보기에서 작업대로 복귀')
    expect(document.activeElement).toBe(button('실제 이야기 미리보기 시작'))
    expect(document.body.style.overflow).not.toBe('hidden')
  })

  it('aborts an in-flight load and ignores its response after unmount', async () => {
    const pending = deferred<unknown>(); fetchMock.mockReturnValue(pending.promise)
    act(() => button('현재 검수와 미리보기 기록 불러오기').click())
    const signal = fetchMock.mock.calls[0][1].signal as AbortSignal
    act(() => root.unmount()); mounted = false
    expect(signal.aborted).toBe(true)
    await act(async () => pending.resolve({ ok: true, json: async () => bundle }))
    expect(host.querySelector('img')).toBeNull(); expect(audios).toHaveLength(0)
  })

  it('stops model audio, releases local capture and prevents late completion after unmount', async () => {
    await open(); await click(`${receipt.request.brief.title} 이야기 시작`)
    const audio = audios[0]; act(() => root.unmount()); mounted = false
    expect(audio.pause).toHaveBeenCalled(); expect(audio.onended).toBeNull(); expect(audio.onerror).toBeNull()
    expect(mocks.cancel).toHaveBeenCalled(); expect(document.body.style.overflow).not.toBe('hidden')
  })
})
