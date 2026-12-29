// apps/web/src/components/kids/__tests__/play-library.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayLibrary, type PlayLibraryBook } from '../PlayLibrary'
import { KidsHome } from '../KidsApp'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), track: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, failed: false, playing: false }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))

let host: HTMLDivElement
let root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const books = (): PlayLibraryBook[] => [0, 1, 5].map(index => KIDS_COURSES[index]).map(course => ({ courseId: course.id, revision: course.revision, activity: course.activities.find(activity => activity.kind === 'book')! }))
const find = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === label)!
async function click(label: string) { await act(async () => find(label).click()) }
async function render(node: React.ReactNode) { await act(async () => root.render(node)) }
beforeEach(() => {
  vi.clearAllMocks()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.setAttribute('open', '') })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.removeAttribute('open') })
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })

describe('Play picture-book library', () => {
  it('opens from home without changing the course cursor or playing an arbitrary book', async () => {
    await render(<KidsHome availability={{ course: KIDS_COURSES[2], reason: 'ready' }} initialProgress={2} library={books()} />)
    await click('그림책 도서관 열기')
    expect(host.querySelector('dialog[aria-label="그림책 도서관"]')).not.toBeNull()
    expect(host.querySelectorAll('.kids-library-book')).toHaveLength(3)
    expect(mocks.play).not.toHaveBeenCalled()
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'start', activity: 'book' } })
    await click('도서관 닫기')
    expect(host.querySelector('dialog')).toBeNull()
    expect(host.querySelector('.kids-journey-node[aria-current="step"]')).not.toBeNull()
  })

  it('binds the selected past book to its own server read cursor and page receipt', async () => {
    const entries = books()
    const begin = vi.fn().mockResolvedValue({ readId: 'past-book-read', pageIndex: 1 })
    const page = vi.fn().mockResolvedValue(undefined)
    entries[1] = { ...entries[1], onBegin: begin, onPage: page }
    const other = vi.fn()
    entries[2] = { ...entries[2], onBegin: other }
    await render(<PlayLibrary books={entries} canRead play={mocks.play} stop={mocks.stop} onClose={vi.fn()} />)
    await act(async () => host.querySelectorAll<HTMLButtonElement>('.kids-library-book')[1].click())
    expect(begin).toHaveBeenCalledOnce()
    expect(other).not.toHaveBeenCalled()
    expect(host.querySelector('dialog[aria-label="Read the book again"] [aria-label="5장 중 2장"]')).not.toBeNull()
    await click('Next activity')
    expect(page).toHaveBeenCalledWith('past-book-read', 1)
    expect(mocks.play).not.toHaveBeenCalledWith(entries[1].activity.instructionAudio)
    await click('Close the book')
    expect(host.querySelector('dialog[aria-label="그림책 도서관"]')).not.toBeNull()
    expect(host.querySelector('dialog[aria-label="Read the book again"]')).toBeNull()
  })

  it('does not start a free book after the time budget closes', async () => {
    const begin = vi.fn()
    await render(<PlayLibrary books={books().map(book => ({ ...book, onBegin: begin }))} canRead={false} play={mocks.play} stop={mocks.stop} onClose={vi.fn()} />)
    await act(async () => host.querySelector<HTMLButtonElement>('.kids-library-book')!.click())
    expect(begin).not.toHaveBeenCalled()
    expect(mocks.play).not.toHaveBeenCalled()
    expect(find('도서관 닫기').disabled).toBe(false)
  })

  it('keeps a book available with a picture fallback if the cover request fails', async () => {
    await render(<PlayLibrary books={books()} canRead play={mocks.play} stop={mocks.stop} onClose={vi.fn()} />)
    await act(async () => host.querySelector('.kids-library-book img')!.dispatchEvent(new Event('error')))
    expect(host.querySelector('.kids-library-book')!.querySelector('img')).toBeNull()
    await act(async () => host.querySelector<HTMLButtonElement>('.kids-library-book')!.click())
    expect(host.querySelector('dialog[aria-label="Read the book again"]')).not.toBeNull()
  })

  it('preserves direct replay when the first course has only one book', async () => {
    await render(<KidsHome availability={{ course: KIDS_COURSES[0], reason: 'ready' }} initialProgress={0} library={books().slice(0, 1)} />)
    await click('그림책 다시 읽기')
    expect(host.querySelector('dialog[aria-label="그림책 도서관"]')).toBeNull()
    expect(host.querySelector('dialog[aria-label="Read the book again"]')).not.toBeNull()
  })
})
