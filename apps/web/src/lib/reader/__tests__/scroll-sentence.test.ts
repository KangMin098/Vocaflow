// apps/web/src/lib/reader/__tests__/scroll-sentence.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { scrollReaderSentence } from '../scroll-sentence'

afterEach(() => { vi.unstubAllGlobals() })

function fixture(top: number, paneExists = true, overflowY = 'auto') {
  vi.stubGlobal('window', { innerHeight: 900 })
  vi.stubGlobal('getComputedStyle', () => ({ overflowY }))
  const pane = { clientHeight: 400, scrollHeight: 1000, scrollTop: 100, scrollTo: vi.fn(), getBoundingClientRect: () => ({ top: 80 }) }
  const sentence = { closest: () => paneExists ? pane : null, getBoundingClientRect: () => ({ top, bottom: top + 20, height: 20 }), scrollIntoView: vi.fn() }
  return { pane, sentence: sentence as unknown as HTMLElement, outerScroll: sentence.scrollIntoView }
}

describe('reader sentence scrolling', () => {
  it('moves an offscreen playing sentence inside its text pane without moving the book', () => {
    const { pane, sentence, outerScroll } = fixture(600)
    scrollReaderSentence(sentence, 'smooth', true)
    expect(pane.scrollTo).toHaveBeenCalledWith({ top: 430, behavior: 'smooth' })
    expect(outerScroll).not.toHaveBeenCalled()
  })
  it('keeps an already visible sentence still and moves an explicit evidence request', () => {
    const { pane, sentence } = fixture(200)
    scrollReaderSentence(sentence, 'auto', true)
    expect(pane.scrollTo).not.toHaveBeenCalled()
    scrollReaderSentence(sentence)
    expect(pane.scrollTo).toHaveBeenCalledWith({ top: 30, behavior: 'auto' })
  })
  it('limits movement to the end of the current page', () => {
    const { pane, sentence } = fixture(1400)
    scrollReaderSentence(sentence)
    expect(pane.scrollTo).toHaveBeenCalledWith({ top: 600, behavior: 'auto' })
  })
  it('preserves ordinary reading and unconstrained text layouts', () => {
    for (const [exists, overflow] of [[false, 'auto'], [true, 'visible']] as const) {
      const { pane, sentence, outerScroll } = fixture(950, exists, overflow)
      scrollReaderSentence(sentence, 'auto', true)
      expect(outerScroll).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' })
      expect(pane.scrollTo).not.toHaveBeenCalled()
    }
  })
})
