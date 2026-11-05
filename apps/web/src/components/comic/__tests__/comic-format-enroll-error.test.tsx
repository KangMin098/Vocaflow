// apps/web/src/components/comic/__tests__/comic-format-enroll-error.test.tsx
// Invoke the real book-entry handler with isolated state, enrollment and router boundaries; no browser or network.
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ states: [] as unknown[], cursor: 0, enroll: vi.fn(), push: vi.fn() }))

vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = h.cursor++
    if (!(index in h.states)) h.states[index] = initial
    return [h.states[index], (value: unknown) => { h.states[index] = value }]
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push }) }))
vi.mock('next/link', () => ({ default: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a> }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ boundary: 'isolated' }) }))
vi.mock('@/lib/library/enroll', () => ({ enrollBook: h.enroll }))

import { ComicFormatChoice, type ComicFormatChoiceProps } from '../ComicFormatChoice'

const BASE: ComicFormatChoiceProps = {
  bookId: 'fixture-book', comicHref: null, textHref: null, audioHref: null,
  hasAudio: true, isLoggedIn: true, enrolled: false,
  panelsTotal: 0, chapterCount: 2, readingMinutes: 10,
  prescription: { pick: 'text', reason: 'Fixture recommendation' },
}
const MESSAGE = '지금은 시작할 수 없었어요. 잠시 후 다시 시도해 주세요.'

function render(overrides: Partial<ComicFormatChoiceProps> = {}) {
  h.cursor = 0
  return ComicFormatChoice({ ...BASE, ...overrides })
}

type Button = ReactElement<{ children?: ReactNode; disabled?: boolean; onClick: () => Promise<void> }>
function buttons(node: ReactNode): Button[] {
  const result: Button[] = []
  Children.forEach(node, (child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return
    if (child.type === 'button') result.push(child as Button)
    result.push(...buttons(child.props.children))
  })
  return result
}
function readButton(tree: ReactNode) {
  const button = buttons(tree).find((node) => renderToStaticMarkup(node).includes('원문으로 읽기'))
  if (!button) throw new Error('READ_BUTTON_NOT_FOUND')
  return button
}

beforeEach(() => {
  h.states = []
  h.cursor = 0
  h.enroll.mockReset()
  h.push.mockReset()
  vi.restoreAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('book reading entry failure recovery', () => {
  it.each([
    new Error('enrollBook failed: permission denied; fixture-user-id https://example.invalid/private-context'),
    new Error('enrollBook: no texts returned'),
    'fixture-server-rejection',
  ])('shows fixed guidance instead of server details and enables the choices again', async (error) => {
    h.enroll.mockRejectedValueOnce(error)
    await readButton(render()).props.onClick()
    const tree = render()
    const html = renderToStaticMarkup(tree)
    expect(html).toContain(`role="alert"`)
    expect(html).toContain(MESSAGE)
    expect(html).not.toMatch(/permission denied|fixture-user-id|example.invalid|no texts returned|fixture-server-rejection/)
    expect(buttons(tree)).toHaveLength(3)
    for (const button of buttons(tree)) expect(button.props.disabled).toBe(false)
    expect(h.push).not.toHaveBeenCalled()
    expect(h.enroll).toHaveBeenCalledTimes(1)
  })

  it('allows an explicit retry after failure and enters the returned own chapter through the existing read route', async () => {
    h.enroll.mockRejectedValueOnce(new Error('fixture failure')).mockResolvedValueOnce(['fixture-first-chapter'])
    await readButton(render()).props.onClick()
    await readButton(render()).props.onClick()
    expect(h.enroll).toHaveBeenCalledTimes(2)
    expect(h.enroll).toHaveBeenLastCalledWith({ boundary: 'isolated' }, 'fixture-book')
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/text/fixture-first-chapter?mode=read')
    expect(renderToStaticMarkup(render())).not.toContain('role="alert"')
  })

  it('keeps choices disabled while the existing enrollment request is pending, then uses the normal read route', async () => {
    let resolve!: (ids: string[]) => void
    h.enroll.mockImplementationOnce(() => new Promise<string[]>((done) => { resolve = done }))
    const pending = readButton(render()).props.onClick()
    for (const button of buttons(render())) expect(button.props.disabled).toBe(true)
    resolve(['fixture-first-chapter'])
    await pending
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/text/fixture-first-chapter?mode=read')
  })
})
