// apps/web/src/components/kids/guide/__tests__/stem-evidence.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { StemEvidence } from '../StemEvidence'
import type { GuideBook } from '../guide-types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement, root: Root
const clip = (url: string) => ({ url, seconds: 1, sha256: 'a'.repeat(64) })
const first = {
  image: '/a', imageAlt: 'A', text: 'One. Two.', audio: '/page',
  voice: [{ text: 'One.', clear: clip('/one'), story: null }, { text: 'Two.', clear: null, story: clip('/story') }],
}
const book: GuideBook = {
  id: 'x', title: 'Read', revision: 1, level: 2, devOnly: true, guide: null, narrationMissing: false, meet: [], names: [],
  pages: [first, { image: '/b', imageAlt: 'B', text: 'Another.', audio: '/b.wav' }, { ...first, text: 'Changed.' }],
}
const play = vi.fn(), stop = vi.fn()
const buttons = () => host.querySelectorAll<HTMLButtonElement>('button.stem-line')
beforeEach(async () => {
  localStorage.setItem('everyen-play-reader:v1:stem-listener', JSON.stringify({ speed: 1.2 }))
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<StemEvidence book={book} pages={[1, 2, 3]} childId="stem-listener" play={play} stop={stop} />))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  localStorage.removeItem('everyen-play-reader:v1:stem-listener')
  vi.clearAllMocks()
})

it('offers only matching clear clips and legacy pages, never reading replacements for a missing sentence', async () => {
  expect(play).not.toHaveBeenCalled()
  expect(buttons()).toHaveLength(2)
  expect(host.querySelectorAll('div.stem-line')).toHaveLength(2)
  expect(host.textContent).toContain('Changed.')
  await act(async () => buttons()[0].click())
  expect(play).toHaveBeenCalledWith('/one', expect.objectContaining({ rate: 1.2 }))
  await act(async () => buttons()[1].click())
  expect(play.mock.calls[1][0]).toBe('/b.wav')
  await act(async () => { play.mock.calls[0][1].onEnd(false) })
  expect(buttons()[1].getAttribute('aria-pressed')).toBe('true')
  expect(host.querySelector('[role=status]')).toBeNull()
  await act(async () => { play.mock.calls[1][1].onEnd(false) })
  expect(host.querySelector('[role=status]')).toBeTruthy()
})

it('stops on the second tap and clears the active scene when hidden', async () => {
  await act(async () => buttons()[0].click())
  await act(async () => buttons()[0].click())
  expect(play).toHaveBeenCalledTimes(1)
  expect(host.querySelector('[data-speaking]')).toBeNull()
  await act(async () => buttons()[1].click())
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  try {
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(host.querySelector('[data-speaking]')).toBeNull()
    expect(stop).toHaveBeenCalledTimes(4)
  } finally { visibility.mockRestore() }
})
