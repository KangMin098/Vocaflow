// apps/web/src/components/kids/__tests__/play-read-aloud.test.tsx
// @vitest-environment happy-dom
import { flatArt } from '@/lib/play-content/flat-art'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayLibrary, type PlayLibraryBook } from '../PlayLibrary'
import { PlayReadAloud } from '../PlayReadAloud'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
const voice = vi.hoisted(() => ({ status: 'idle', recording: null as string | null, unavailableReason: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => voice }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../KidsFigure', () => ({ KidsFigure: () => null }))
let root: Root, host: HTMLDivElement
const play = vi.fn(), stop = vi.fn(), close = vi.fn()
const activity = KIDS_COURSES[1].activities.find(a => a.kind === 'book')!
const book: PlayLibraryBook = { courseId: KIDS_COURSES[1].id, revision: KIDS_COURSES[1].revision, activity }
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => {
  vi.clearAllMocks(); voice.status = 'idle'; voice.recording = null
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.open = true })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.open = false })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
const button = (label: string) => { const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label); if (!found) throw new Error(`Missing ${label}`); return found }
async function click(label: string) { await act(async () => button(label).click()) }
async function render(canRead = true) { await act(async () => root.render(<PlayReadAloud activity={activity} canRead={canRead} play={play} stop={stop} onClose={close} />)) }
describe('local picture-book read aloud', () => {
  it('opens the selected safe book without invoking read or reward receipts', async () => {
    const begin = vi.fn(), page = vi.fn()
    await act(async () => root.render(<PlayLibrary books={[{ ...book, onBegin: begin, onPage: page }]} canRead play={play} stop={stop} onClose={close} />))
    await click('그림책 소리 내어 읽기')
    await act(async () => host.querySelector<HTMLButtonElement>('.kids-library-book')!.click())
    expect(host.querySelector('dialog[aria-label="Read the book out loud"]')).not.toBeNull()
    await click('Next page')
    expect(begin).not.toHaveBeenCalled(); expect(page).not.toHaveBeenCalled()
    expect(host.querySelector('.play-read-aloud-page img')?.getAttribute('src')).toBe(flatArt(activity.pages[1].image))
  })
  it('plays only the actual current page and hotspot audio', async () => {
    await render(); await click('Hear this page')
    expect(play).toHaveBeenLastCalledWith(activity.pages[0].audio)
    await click(`Hear ${activity.pages[0].words[activity.pages[0].hotspots[0].wordIndex].word}`)
    expect(play).toHaveBeenLastCalledWith(activity.pages[0].words[activity.pages[0].hotspots[0].wordIndex].audio)
    await click('Next page'); await click('Hear this page')
    expect(play).toHaveBeenLastCalledWith(activity.pages[1].audio)
    expect(voice.cancel).toHaveBeenCalled()
  })
  it('gates duplicate capture, page changes and cancel while permission is pending', async () => {
    voice.status = 'requesting'; await render()
    expect(button('Next page').disabled).toBe(true); expect(button('Close').disabled).toBe(true)
    const event = new Event('cancel', { cancelable: true })
    await act(async () => host.querySelector('dialog')!.dispatchEvent(event))
    expect(event.defaultPrevented).toBe(true); expect(close).not.toHaveBeenCalled()
    await click('Cancel recording'); expect(voice.cancel).toHaveBeenCalled()
  })
  it('locks synchronously before a capture request can be duplicated', async () => {
    await render(); await act(async () => { button('Record my voice for this page').click(); button('Record my voice for this page').click(); button('Next page').click() })
    expect(voice.start).toHaveBeenCalledOnce()
    expect(host.querySelector('[aria-label="Page 1 of 5"]')).not.toBeNull()
  })
  it('can stop and replay a local recording without a server operation', async () => {
    voice.status = 'recording'; await render(); await click('Stop recording'); expect(voice.stopRecording).toHaveBeenCalledOnce()
    voice.status = 'ready'; voice.recording = 'blob:local-voice'; await render(); await click('Hear my voice')
    expect(host.querySelector('audio')?.getAttribute('src')).toBe('blob:local-voice')
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalled()
  })
  it('recovers denied microphone access with an explicit local-only path', async () => {
    voice.status = 'unavailable'; await render()
    expect(host.querySelector('[role="status"]')?.textContent).toContain('No mic?')
    await click('Read out loud without the mic')
    expect(button('Read out loud without the mic').getAttribute('aria-pressed')).toBe('true')
    await click('Next page')
    expect(button('Read out loud without the mic').getAttribute('aria-pressed')).toBe('false')
  })
  it('provides a retry when native local playback rejects', async () => {
    voice.recording = 'blob:local'; voice.status = 'ready'; vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error('blocked'))
    await render(); await click('Hear my voice'); await click('Play my voice again')
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2)
  })
  it('discards capture and prevents playback when the time budget closes', async () => {
    voice.status = 'recording'; await render(); voice.cancel.mockClear(); await render(false)
    expect(voice.cancel).toHaveBeenCalledOnce(); expect(button('Next page').disabled).toBe(true)
    expect(button('Hear this page').disabled).toBe(true)
  })
  it('cancels capture on image failure and offers a picture retry', async () => {
    await render(); await act(async () => host.querySelector('img')!.dispatchEvent(new Event('error')))
    expect(voice.cancel).toHaveBeenCalled(); expect(button('Record my voice for this page').disabled).toBe(true)
    await click('Load the picture again'); expect(host.querySelector('img')).not.toBeNull()
  })
  it('preserves the authored image ratio for correctly positioned hotspots', async () => {
    await render(); const image = host.querySelector('img')!
    Object.defineProperties(image, { naturalWidth: { value: 1200 }, naturalHeight: { value: 800 } })
    await act(async () => image.dispatchEvent(new Event('load')))
    const frame = host.querySelector<HTMLElement>('.play-read-aloud-page')!
    expect(frame.style.aspectRatio).toBe('1.5 / 1')
  })
  it('pauses voice and story audio, cancels capture and restores focus on removal', async () => {
    const previous = document.createElement('button'); document.body.append(previous); previous.focus()
    await render(); await act(async () => root.render(null))
    expect(voice.cancel).toHaveBeenCalled(); expect(stop).toHaveBeenCalled()
    expect(document.activeElement).toBe(previous); previous.remove()
  })
  it('discards capture and local replay on backgrounding', async () => {
    await render(); voice.cancel.mockClear(); stop.mockClear()
    await act(async () => window.dispatchEvent(new Event('pagehide')))
    expect(voice.cancel).toHaveBeenCalledOnce(); expect(stop).toHaveBeenCalledOnce()
  })
  it('closes the active read-aloud when its authorized source is removed', async () => {
    await act(async () => root.render(<PlayLibrary books={[book]} canRead play={play} stop={stop} onClose={close} />))
    await click('그림책 소리 내어 읽기'); await act(async () => host.querySelector<HTMLButtonElement>('.kids-library-book')!.click())
    voice.cancel.mockClear()
    await act(async () => root.render(<PlayLibrary books={[]} canRead play={play} stop={stop} onClose={close} />))
    expect(host.querySelector('dialog[aria-label="Read the book out loud"]')).toBeNull()
    expect(voice.cancel).toHaveBeenCalled()
  })
})
