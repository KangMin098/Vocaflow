// apps/web/src/components/kids/guide/__tests__/guide-home-shelf.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { GuideHomeShelf, type GuideHomeActions } from '../GuideHomeShelf'
import type { GuideBook } from '../guide-types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const book = { id: 'one', title: 'Tree', pages: [{ image: '/tree', text: 'Tree.' }], guide: {}, exploration: {} } as unknown as GuideBook
const actions = (): GuideHomeActions => ({
  books: async () => [book], readBooks: async () => [], mail: async () => { throw new Error('offline') },
  check: vi.fn(), save: vi.fn(), explore: vi.fn(), linkDone: vi.fn(),
})
const host = document.createElement('div')
let root: ReturnType<typeof createRoot>
async function show(port: GuideHomeActions) {
  root = createRoot(host)
  await act(async () => root.render(<GuideHomeShelf childId="learner" actions={port} />))
}
afterEach(() => act(() => root.unmount()))

it('keeps the book and STEM entry when mail fails', async () => {
  await show(actions())
  expect(host.querySelector('.play-guide-home-book')).toBeTruthy()
  expect(host.querySelector('.stem-launch')?.textContent).toContain('Tree')
})

it('allows only the authorized exploration while reading history is unavailable', async () => {
  await show({ ...actions(), readBooks: async () => { throw new Error('offline') } })
  expect(host.querySelector('.stem-launch')).toBeTruthy()
  expect(host.querySelector('.play-guide-home-book')).toBeNull()
})

it('does not restore an old exploration after reconnecting', async () => {
  let finish!: (items: GuideBook[]) => void
  const pending = new Promise<GuideBook[]>(resolve => { finish = resolve })
  await show({ ...actions(), books: vi.fn().mockReturnValueOnce(pending).mockResolvedValue([]) })
  await act(async () => { window.dispatchEvent(new Event('online')) })
  await act(async () => { finish([book]) })
  expect(host.querySelector('.play-guide-home')).toBeNull()
})

it('requires both the server-provided activity and the submit action', async () => {
  await show({ ...actions(), explore: undefined })
  expect(host.querySelector('.stem-launch')).toBeNull()
})

it('retries only the missing history and leaves mail and the outbox alone', async () => {
  const port = actions()
  const books = vi.fn(port.books), mail = vi.fn(port.mail)
  const readBooks = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(['one'])
  await show({ ...port, books, mail, readBooks })
  const retry = host.querySelector<HTMLButtonElement>('.shelf-retry')!
  expect(host.querySelector('.play-guide-home-book')).toBeNull()
  await act(async () => retry.click())
  expect(host.querySelector('.play-guide-shelf-book')?.textContent).toContain('Tree')
  expect(host.querySelector('.shelf-retry')).toBeNull()
  expect(readBooks).toHaveBeenCalledTimes(2)
  expect(books).toHaveBeenCalledOnce()
  expect(mail).toHaveBeenCalledOnce()
  expect(port.save).not.toHaveBeenCalled()
})

it('ignores late rereads after reconnecting, even if the new list is empty', async () => {
  let finish!: (items: unknown[]) => void
  const old = new Promise<unknown[]>(resolve => { finish = resolve })
  const rereads = vi.fn().mockReturnValueOnce(old).mockResolvedValue([])
  await show({ ...actions(), books: async () => [], rereads })
  await act(async () => { window.dispatchEvent(new Event('online')) })
  await act(async () => { finish([{ ...book, level: 1, cover: '/tree' }]) })
  expect(rereads).toHaveBeenCalledTimes(2)
  expect(host.querySelector('.play-guide-home')).toBeNull()
})

it('offers a retry for a stalled catalog and does not let the late catalog replace it', async () => {
  vi.useFakeTimers()
  try {
    let finish!: (items: GuideBook[]) => void
    const old = new Promise<GuideBook[]>(resolve => { finish = resolve })
    const books = vi.fn().mockReturnValueOnce(old).mockResolvedValue([])
    await show({ ...actions(), books })
    await act(async () => { vi.advanceTimersByTime(15000) })
    await act(async () => host.querySelector<HTMLButtonElement>('.shelf-retry')!.click())
    await act(async () => { finish([book]) })
    expect(books).toHaveBeenCalledTimes(2)
    expect(host.querySelector('.play-guide-home')).toBeNull()
  } finally { vi.useRealTimers() }
})

it('opens the assigned book from its cover even with no past reads, without granting a reread', async () => {
  const start = vi.fn()
  const port = { ...actions(), books: async () => [], mail: async () => [] }
  root = createRoot(host)
  await act(async () => root.render(<GuideHomeShelf childId="first" actions={port}
    today={{ book: { id: 'first', level: 1, title: 'Tree', cover: '/real-cover', pages: [{ image: '/tree', imageAlt: 'Tree', text: 'Tree.', audio: '/tree.wav' }] }, start }} />))
  await act(async () => host.querySelector<HTMLButtonElement>('.folio-launch')!.click())
  expect(host.querySelector('.folio-grid img')?.getAttribute('src')).toBe('/real-cover')
  await act(async () => host.querySelector<HTMLButtonElement>('.folio-grid button')!.click())
  expect(host.querySelector('.folio-details')?.textContent).not.toContain('Finished')
  expect(host.querySelectorAll('.folio-actions button')).toHaveLength(1)
  await act(async () => host.querySelector<HTMLButtonElement>('.folio-actions button')!.click())
  expect(start).toHaveBeenCalledOnce()
  expect(port.save).not.toHaveBeenCalled()
})
