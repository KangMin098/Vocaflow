// apps/web/src/components/kids/guide/__tests__/stem-evidence.test.tsx
// @vitest-environment happy-dom
import { useDeskPlayback, writingSource } from '../StemJourney'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useVoiceRecorder } from '../../useVoiceRecorder'
import { StemEvidence, StemPicks } from '../StemEvidence'
import type { GuideBook } from '../guide-types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.mock('../../useVoiceRecorder', () => ({ useVoiceRecorder: vi.fn() }))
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
  vi.mocked(useVoiceRecorder).mockReturnValue({ status: 'ready', recording: 'blob:mine', unavailableReason: null, start: vi.fn(), stopRecording: vi.fn(), cancel: vi.fn() })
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

it('maps evidence to reader marks only at matching sentence boundaries without granting practice', async () => {
  const toggle = vi.fn()
  const merged = { ...first, voice: [{ ...first.voice[0], text: first.text }] }
  const sample = { ...book, pages: [merged, first, { ...first, voice: undefined }] }
  await act(async () => root.render(<StemEvidence book={sample} marks={{ ids: new Set(['1-1']), toggle }}
    pages={[1, 2, 3]} childId="stem-listener" play={play} stop={stop} />))
  const marks = host.querySelectorAll<HTMLButtonElement>('.stem-mark')
  expect(marks).toHaveLength(2)
  expect(marks[1].getAttribute('aria-pressed')).toBe('true')
  await act(async () => marks[0].click())
  expect(toggle).toHaveBeenCalledWith('1-0')
  expect(play).not.toHaveBeenCalled()
  expect(host.querySelector('.stem-practice-open')).toBeNull()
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

it('stops audio between questions and keeps only completed listening available for practice', async () => {
  const show = (pages: number[]) => act(async () => root.render(
    <StemEvidence book={book} pages={pages} childId="stem-listener" play={play} stop={stop} />))
  await act(async () => buttons()[0].click())
  const late = play.mock.calls[0][1].onEnd
  stop.mockClear()
  await show([2])
  expect(stop).toHaveBeenCalled()
  await act(async () => { late(true) })
  await show([1])
  expect(host.querySelector('.stem-practice-open')).toBeNull()
  await act(async () => buttons()[0].click())
  await act(async () => { play.mock.calls[1][1].onEnd(true) })
  await show([2])
  expect(host.querySelector('.stem-practice-open')).toBeNull()
  await show([1])
  expect(host.querySelector('.stem-practice-open')).toBeTruthy()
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

it('offers practice only after a matching clear sentence ends successfully', async () => {
  for (const [index, ok] of [[1, true], [0, false]] as const) {
    await act(async () => buttons()[index].click())
    await act(async () => play.mock.calls.at(-1)![1].onEnd(ok))
    expect(host.querySelector('.stem-practice-open')).toBeNull()
  }
  await act(async () => buttons()[0].click())
  expect(host.querySelector('.stem-practice-open')).toBeNull()
  await act(async () => play.mock.calls.at(-1)![1].onEnd(true))
  expect(host.querySelectorAll('.stem-practice-open')).toHaveLength(1)
})

it.each([true, false])('rehearses the heard clear line three times with manual turns %s', async manualTurns => {
  vi.useFakeTimers()
  try {
    localStorage.setItem('everyen-play-reader:v1:stem-listener', JSON.stringify({ manualTurns, extraTime: true }))
    const click = (selector: string) => act(async () => host.querySelector<HTMLButtonElement>(selector)!.click())
    await click('button.stem-line')
    await act(async () => play.mock.calls[0][1].onEnd(true))
    await click('.stem-practice-open')
    await click('.stem-repeat')
    for (let round = 1; round <= 3; round++) {
      expect(play.mock.calls[round][0]).toBe('/one')
      await act(async () => play.mock.calls[round][1].onEnd(true))
      await act(async () => { vi.advanceTimersByTime(manualTurns ? 30000 : 1999) })
      expect(host.querySelector('.stem-ready')).toBeTruthy()
      expect(play).toHaveBeenCalledTimes(round + 1)
      if (manualTurns) await click('.stem-ready')
      else await act(async () => { vi.advanceTimersByTime(1) })
    }
    expect(host.querySelector('.stem-repeat')).toBeTruthy()
    await click('.stem-repeat')
    await act(async () => play.mock.calls[4][1].onEnd(false))
    expect(host.querySelector('.stem-ready')).toBeNull()
    await click('.stem-repeat')
    await click('.stem-stop')
    await act(async () => play.mock.calls[5][1].onEnd(true))
    expect(host.querySelector('.stem-ready')).toBeNull()
  } finally { vi.useRealTimers() }
})

it('compares at native recording speed and discards interrupted or failed sequences', async () => {
  const click = (selector: string) => act(async () => host.querySelector<HTMLButtonElement>(selector)!.click())
  await act(async () => buttons()[0].click())
  await act(async () => play.mock.calls[0][1].onEnd(true))
  await click('.stem-practice-open')
  expect(host.querySelector('.stem-practice p')?.textContent).toBe('One.')
  play.mockClear()
  await click('.stem-compare')
  await click('.stem-stop')
  await act(async () => play.mock.calls[0][1].onEnd(true))
  expect(play).toHaveBeenCalledTimes(1)
  await click('.stem-compare')
  await act(async () => play.mock.calls[1][1].onEnd(false))
  expect(play).toHaveBeenCalledTimes(2)
  await click('.stem-compare')
  expect(play.mock.calls[2][0]).toBe('/one')
  expect(play.mock.calls[2][1].rate).toBe(1.2)
  await act(async () => play.mock.calls[2][1].onEnd(true))
  expect(play.mock.calls[3][0]).toBe('blob:mine')
  expect(play.mock.calls[3][1].rate).toBe(1)
  await act(async () => play.mock.calls[3][1].onEnd(true))
  await click('.stem-compare')
  await click('.stem-practice header button')
  await act(async () => play.mock.calls[4][1].onEnd(true))
  expect(play).toHaveBeenCalledTimes(5)
  expect(host.querySelector('.stem-practice')).toBeNull()
})

const complete = { ...book, pages: [{ ...first, voice: [first.voice[0], { ...first.voice[1], clear: clip('/two') }] }] }
const evidencePages = [1]
const showComplete = (reviewing = false) => act(async () => root.render(
  <StemEvidence book={complete} pages={evidencePages} reviewing={reviewing} childId="stem-listener" play={play} stop={stop} />))
const pageButton = () => host.querySelector<HTMLButtonElement>('.stem-listen-page')!

it('plays a complete evidence page in order and unlocks practice only for finished lines', async () => {
  expect(pageButton()).toBeNull()
  await showComplete()
  await act(async () => pageButton().click())
  expect(play).toHaveBeenCalledTimes(1)
  expect(play.mock.calls[0][0]).toBe('/one')
  expect(buttons()[0].getAttribute('aria-pressed')).toBe('true')
  await act(async () => { play.mock.calls[0][1].onEnd(true) })
  expect(play).toHaveBeenLastCalledWith('/two', expect.objectContaining({ rate: 1.2 }))
  expect(buttons()[1].getAttribute('aria-pressed')).toBe('true')
  expect(host.querySelectorAll('.stem-practice-open')).toHaveLength(1)
  await act(async () => { play.mock.calls[1][1].onEnd(true) })
  expect(pageButton().getAttribute('aria-pressed')).toBe('false')
  expect(host.querySelectorAll('.stem-practice-open')).toHaveLength(2)
})

it('cancels the next sentence on stop, opening a chosen scene, switching clips or playback failure', async () => {
  await showComplete()
  await act(async () => pageButton().click())
  await act(async () => pageButton().click())
  await act(async () => { play.mock.calls[0][1].onEnd(true) })
  await act(async () => pageButton().click())
  await showComplete(true)
  await showComplete()
  expect(host.querySelector('[data-speaking]')).toBeNull()
  await act(async () => { play.mock.calls[1][1].onEnd(true) })
  await act(async () => pageButton().click())
  await act(async () => buttons()[1].click())
  await act(async () => { play.mock.calls[2][1].onEnd(true) })
  expect(play.mock.calls.map(call => call[0])).toEqual(['/one', '/one', '/one', '/two'])
  await act(async () => pageButton().click())
  await act(async () => { play.mock.calls[4][1].onEnd(false) })
  expect(play).toHaveBeenCalledTimes(5)
  expect(host.querySelector('.stem-practice-open')).toBeNull()
  expect(host.querySelector('[role=status]')).toBeTruthy()
})

it('applies spacing and playback speed changed while reopening the story without losing practice', async () => {
  await showComplete()
  await act(async () => buttons()[0].click())
  await act(async () => { play.mock.calls[0][1].onEnd(true) })
  await showComplete(true)
  localStorage.setItem('everyen-play-reader:v1:stem-listener', JSON.stringify({ lines: 40, letters: 8, words: 12, speed: 0.85 }))
  await showComplete()
  const style = host.querySelector<HTMLElement>('.stem-evidence')!.style
  expect(style.getPropertyValue('--reader-line-gap')).toBe('0.4em')
  expect(style.getPropertyValue('--reader-letter-gap')).toBe('0.08em')
  expect(style.getPropertyValue('--reader-word-gap')).toBe('0.12em')
  expect(host.querySelector('.stem-practice-open')).toBeTruthy()
  await act(async () => buttons()[1].click())
  expect(play).toHaveBeenLastCalledWith('/two', expect.objectContaining({ rate: 0.85 }))
})

it('pairs only comparable predictions, opens the chosen pages and never grades a prediction', async () => {
  const revisit = vi.fn()
  const question = { en: 'Where?', choices: [1, 2, 3], count: 1, pictures: true }
  const show = (choices: number[], picks: number[], before?: number) => act(async () => root.render(
    <StemPicks book={book} question={{ ...question, choices, count: picks.length }} picks={picks} revisit={revisit}
      prediction={before ? { question, pick: before } : undefined} />))
  await show([3, 2, 1], [2], 3)
  const scenes = () => Array.from(host.querySelectorAll<HTMLButtonElement>('.stem-thoughts button'))
  expect(scenes().map(el => el.textContent)).toEqual(['BeforePage 3', 'AfterPage 2'])
  scenes().forEach(el => el.click())
  expect(revisit.mock.calls).toEqual([[3], [2]])
  await show([1, 2, 3], [2], 2)
  expect(scenes().map(el => el.textContent)).toEqual(['Before and afterPage 2'])
  await show([1, 2], [1], 2)
  expect(scenes()).toHaveLength(0)
  await show([1, 2, 3], [1, 3, 2], 2)
  expect(scenes()).toHaveLength(0)
  expect(host.querySelectorAll('.stem-picks button')).toHaveLength(3)
  await show([1, 2, 3], [2])
  expect(scenes()).toHaveLength(0)
})

it('uses only a matching clear line or an undivided single-sentence recording for writing', () => {
  expect(writingSource(book, { page: 0, sentence: 0 })).toMatchObject({ text: 'One.', audio: '/one' })
  expect(writingSource(book, { page: 0, sentence: 1 })?.audio).toBeFalsy()
  expect(writingSource(book, { page: 1, sentence: 0 })?.audio).toBe('/b.wav')
  expect(writingSource(book, { page: 2, sentence: 0 })?.audio).toBeNull()
  expect(writingSource({ ...book, pages: [{ ...first, voice: undefined }] }, { page: 0, sentence: 1 })?.audio).toBeNull()
  expect(writingSource(book, { page: 0, sentence: 2 })).toBeNull()
})

function Desk() {
  const audio = useDeskPlayback(play, stop)
  return <button onClick={() => audio.listen('compare', '/one', 'blob:mine', 1.2)}>{audio.message}</button>
}

it('plays the selected sentence at reading speed before the unmodified local take', () => {
  act(() => root.render(<Desk />))
  const button = host.querySelector('button')!
  act(() => button.click())
  expect(play).toHaveBeenCalledWith('/one', expect.objectContaining({ rate: 1.2 }))
  act(() => { play.mock.calls[0][1].onEnd(true) })
  expect(button.textContent).toBe('My voice')
  expect(play).toHaveBeenLastCalledWith('blob:mine', expect.objectContaining({ rate: 1 }))
  act(() => { play.mock.calls[1][1].onEnd(true) })
  expect(button.textContent).toBe('')
})

it('never starts a take after stop, failure, or leaving the page while the model loads', () => {
  act(() => root.render(<Desk />))
  const button = host.querySelector('button')!
  act(() => button.click())
  act(() => button.click())
  act(() => button.click())
  act(() => { play.mock.calls[0][1].onEnd(true) })
  act(() => { play.mock.calls[1][1].onEnd(false) })
  expect(button.textContent).toContain('Try again')
  act(() => button.click())
  act(() => { window.dispatchEvent(new Event('pagehide')) })
  act(() => { play.mock.calls[2][1].onEnd(true) })
  expect(button.textContent).toBe('')
  expect(play.mock.calls.map(call => call[0])).toEqual(['/one', '/one', '/one'])
})
