// apps/web/src/components/workspace/__tests__/chapter-bottom-nav.test.tsx
// Exercise actual chapter navigation callbacks without a browser, data writes or network.
import { Children, isValidElement, type MouseEvent, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ push: vi.fn(), scrollTo: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: { children?: ReactNode }) => <a {...props}>{children}</a> }))

import { ChapterBottomNav } from '../ChapterBottomNav'

const chapters = [
  { textId: 'first', chapterIdx: 1, chapterTitle: 'First', status: 'completed' },
  { textId: 'current', chapterIdx: 2, chapterTitle: 'Current', status: 'in_progress' },
  { textId: 'next', chapterIdx: 3, chapterTitle: 'Next', status: 'not_started' },
]
type Control = ReactElement<{
  href?: string
  children?: ReactNode
  'aria-disabled'?: boolean
  'aria-label'?: string
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
}>

function controls(node: ReactNode): Control[] {
  const found: Control[] = []
  Children.forEach(node, (child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return
    found.push(child as Control, ...controls(child.props.children))
  })
  return found
}
function click(overrides = {}) {
  return { preventDefault: vi.fn(), button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...overrides } as unknown as MouseEvent<HTMLAnchorElement>
}

beforeEach(() => {
  h.push.mockReset()
  h.scrollTo.mockReset()
  vi.stubGlobal('window', { scrollTo: h.scrollTo })
})
afterEach(() => { vi.unstubAllGlobals() })

describe('chapter navigation preserves the document being left', () => {
  it.each([
    ['Ctrl', { ctrlKey: true }], ['Meta', { metaKey: true }],
    ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['plain', {}],
  ])('%s previous/next link clicks do not scroll the current document or override native navigation', (_name, keys) => {
    const tree = ChapterBottomNav({ chapters, currentChapterIdx: 2 })
    expect(renderToStaticMarkup(tree)).toContain('href="/text/next?mode=read"')
    const links = controls(tree).filter((node) => node.props.href)
    expect(links.map((node) => node.props.href)).toEqual(['/text/first?mode=read', '/text/next?mode=read'])
    for (const link of links) {
      const event = click(keys)
      link.props.onClick?.(event)
      expect(event.preventDefault).not.toHaveBeenCalled()
    }
    expect(h.push).not.toHaveBeenCalled()
    expect(h.scrollTo).not.toHaveBeenCalled()
  })

  it('number selection leaves destination scrolling to the router and the current document untouched', () => {
    const numbered = controls(ChapterBottomNav({ chapters, currentChapterIdx: 2 }))
      .find((node) => node.props['aria-label'] === 'Chapter 3 — Next')
    expect(numbered).toBeDefined()
    numbered!.props.onClick!(click())
    expect(h.scrollTo).not.toHaveBeenCalled()
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/text/next?mode=read')
  })

  it.each([1, 3])('boundary chapter %s keeps the unavailable direction inert', (currentChapterIdx) => {
    const disabled = controls(ChapterBottomNav({ chapters, currentChapterIdx })).find((node) => node.props['aria-disabled'])
    expect(disabled?.props.href).toBe('#')
    const event = click()
    disabled!.props.onClick!(event)
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    expect(h.scrollTo).not.toHaveBeenCalled()
    expect(h.push).not.toHaveBeenCalled()
  })
})
