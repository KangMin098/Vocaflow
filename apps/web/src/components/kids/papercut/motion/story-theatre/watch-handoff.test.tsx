// apps/web/src/components/kids/papercut/motion/story-theatre/watch-handoff.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { PlayWatchStory } from '../day/PlayWatchStory'
import { type Day } from './playback'
import intake from './server/intake.json'
import { forSelectedBook } from './server/select'
import { selectStory } from './release.fixture'

vi.mock('../../../KidsJourney', () => ({ KidsHoldExit: () => null }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const selected = intake.stories.find((s) => s.storyId === 'unit-fit-numbers')!
const accepted = {
  ...selected,
  publicRights: true,
  independentPass: true,
  verifiedGetSha256: selected.sha256,
}
const day = {
  beforeReading: true,
  optIn: true,
  alreadyShown: false,
  independent: false,
  learningSeconds: 120,
  presentationSeconds: 0,
  reduced: false,
}
let host: HTMLDivElement, root: Root
const finish = vi.fn()
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  finish.mockReset()
})
function mount(changes: Partial<Day> = {}, base: string | null = '/v1', liveList = false) {
  const entry = liveList
    ? forSelectedBook(selected, { ...day, ...changes })
    : selectStory(selected, accepted, { ...day, ...changes })
  act(() =>
    root.render(
      entry?.mode === 'movie' ? (
        <PlayWatchStory
          bookId={selected.bookId}
          base={base}
          stories={[entry.story]}
          onEnd={finish}
        />
      ) : (
        <div data-target={entry?.mode ?? 'book'} />
      )
    )
  )
  return host.querySelector('video')
}
function play(seconds: number, event: string) {
  const v = mount()!
  expect(v.src).toContain('/' + selected.object)
  Object.defineProperty(v, 'played', { value: { length: 1, start: () => 0, end: () => seconds } })
  act(() => {
    if (event === 'Escape') window.dispatchEvent(new KeyboardEvent('keydown', { key: event }))
    else v.dispatchEvent(new Event(event))
  })
  act(() => v.dispatchEvent(new Event('ended')))
  expect(finish).toHaveBeenCalledTimes(1)
}
it('approved test fixture reaches the existing player and returns listening only', () => {
  play(30, 'ended')
  expect(finish.mock.calls[0][0]).toEqual({ watchedFull: true, listenedSeconds: 17 })
  expect(mount({ alreadyShown: true })).toBeNull()
})
it('skips the film on refusal, independent checks or reduced motion', () => {
  for (const patch of [{ optIn: false }, { independent: true }, { reduced: true }]) {
    expect(mount(patch)).toBeNull()
    expect(host.firstElementChild?.getAttribute('data-target')).toBe(
      patch.reduced ? 'still-pages' : 'book'
    )
  }
})
it('missing base immediately gives control back to the caller', () => {
  expect(mount({}, null)).toBeNull()
  expect(finish).toHaveBeenCalledWith({ watchedFull: false, listenedSeconds: 0 })
})
it('failure cannot manufacture hearing', () => {
  play(0, 'error')
  expect(finish).toHaveBeenCalledWith({ watchedFull: false, listenedSeconds: 0 })
})
it('early exit keeps only speech through escape', () => {
  play(2, 'Escape')
  expect(finish).toHaveBeenCalledWith({ watchedFull: false, listenedSeconds: 1 })
})

it('no approved file renders the book without a video or request', () => {
  const request = vi.spyOn(globalThis, 'fetch')
  expect(mount({}, '/v1', true)).toBeNull()
  expect(host.querySelector('[data-target="book"]')).toBeTruthy()
  expect(request).not.toHaveBeenCalled()
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
})
