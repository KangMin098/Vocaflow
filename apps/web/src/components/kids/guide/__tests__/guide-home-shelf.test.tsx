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
