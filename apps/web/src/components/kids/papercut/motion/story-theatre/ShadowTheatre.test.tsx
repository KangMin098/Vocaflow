// apps/web/src/components/kids/papercut/motion/story-theatre/ShadowTheatre.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ShadowTheatre } from './ShadowTheatre'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const pages = ['Fox', 'Box', 'Hen'].map((imageAlt, i) => ({
  imageAlt,
  image: '/kids/media/' + i + '.webp',
  text: '',
  audio: '',
}))
const book = {
  id: 'fox',
  revision: 2,
  pages,
  retell: pages.map((p) => ({ ...p, keywords: ['fox'] })),
  patterns: [{ frame: 'The fox is ___.', slot: ['here'] }],
  allowedSentences: ['The fox is here.'],
}
const props = {
  book,
  source: 'today' as const,
  readFinished: true,
  island: 6,
  priorExposure: false,
  reduced: true,
  starter: { play: vi.fn(), stop: vi.fn() },
  question: { pageImage: pages[1].image, prompt: 'Where is the fox?' },
  onExit: vi.fn(),
}
let root: Root, host: HTMLDivElement
beforeEach(() => {
  vi.clearAllMocks()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})
const open = (change: Partial<React.ComponentProps<typeof ShadowTheatre>> = {}) =>
  act(() => root.render(<ShadowTheatre {...props} {...change} />))
function click(name: string) {
  const b = Array.from(host.querySelectorAll('button')).find(
    (x) => x.textContent === name || x.querySelector('img')?.alt === name
  )
  expect(b?.disabled, name).toBe(false)
  act(() => b!.click())
}
function play(names = ['Fox', 'Box', 'Hen']) {
  names.forEach(click)
  click('Play my story')
  const seen = () => host.querySelector('figure img')?.getAttribute('alt')
  expect(seen()).toBe(names[0])
  click('Next scene')
  expect(seen()).toBe(names[1])
  click('Next scene')
  expect(seen()).toBe(names[2])
}
describe('shadow theatre', () => {
  it('only opens for a finished daily book with three bound pictures', () => {
    for (const change of [
      { island: 4 },
      { readFinished: false },
      { source: 'shelf' as const },
      { book: { ...book, pages: pages.slice(1) } },
    ]) {
      open(change)
      expect(host.children).toHaveLength(0)
    }
  })
  it('island 5 performs the chosen order and permits rearrangement without a score', () => {
    open({ island: 5 })
    play(['Hen', 'Fox', 'Box'])
    click('Arrange again')
    play()
    expect(host.textContent).not.toContain('Tell it')
    click('Back to book')
    expect(props.onExit).toHaveBeenCalledWith({ skipped: false, assisted: true, replayed: true })
  })
  it('offers speech first, never auto-plays the hint, then offers word tiles', () => {
    open()
    play()
    click('Tell it')
    expect(props.starter.play).not.toHaveBeenCalled()
    expect(host.textContent).not.toContain(book.allowedSentences[0])
    click('Hear a starter')
    expect(props.starter.play).toHaveBeenCalledTimes(1)
    click('Write it')
    expect(host.querySelector('input')).toBeNull()
    ;['The', 'fox', 'is', 'here.'].forEach(click)
    click('Keep my sentence')
    click('Done')
    expect(props.onExit).toHaveBeenCalledWith({ skipped: false, assisted: true, replayed: false })
  })
  for (const island of [6, 7])
    it('accepts original text locally at ' + island, () => {
      open({ island, lateIslandSix: island === 6 })
      play()
      click('Tell it')
      click('Write it')
      const input = host.querySelector('input')!
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
          input,
          'In my garden.'
        )
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      click('Keep my sentence')
      expect(host.querySelector('figcaption')?.textContent).toBe('In my garden.')
      click('Done')
      expect(props.onExit).toHaveBeenCalledWith({
        skipped: false,
        assisted: false,
        replayed: false,
      })
    })
  it('returns after missing media and escape without reading credit', () => {
    open({ priorExposure: true })
    act(() => host.querySelector('img')!.dispatchEvent(new Event('error')))
    click('Back')
    act(() =>
      host
        .querySelector('section')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    )
    expect(props.onExit).toHaveBeenCalledTimes(1)
    expect(props.onExit).toHaveBeenCalledWith({ skipped: true, assisted: true, replayed: false })
  })
})
