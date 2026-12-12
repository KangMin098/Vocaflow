// apps/web/src/components/kids/__tests__/play-library-expansion.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayLibrary, type PlayLibraryBook } from '../PlayLibrary'
import type { PlayExpansionBindings } from '../PlayExpansionHub'
import type { PlayExpansionState } from '@/app/kids/_data/expansion'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
vi.mock('../KidsFigure', () => ({ KidsFigure: ({ word }: { word: { word: string } }) => <span data-word={word.word} /> }))
vi.mock('../KidsJourney', () => ({ KidsBookReplay: ({ activity, onClose }: { activity: { id: string }; onClose: () => void }) => <section aria-label="선택한 그림책" data-activity={activity.id}><button aria-label="그림책 다시 책장으로" onClick={onClose} /></section> }))
const state: PlayExpansionState = { available: true, favorites: [], praise: [], assessments: [], adjustments: [] }
function bindings(): PlayExpansionBindings { return { childId: 'child-a', state, islands: [], words: [], currentUnitId: 'sky-things', completedUnitIds: [], onFavorite: vi.fn().mockResolvedValue(state), onPraise: vi.fn().mockResolvedValue(state), onOpenPraise: vi.fn().mockResolvedValue(state), onLoadAssessment: vi.fn().mockResolvedValue(null), onSubmitAssessment: vi.fn().mockResolvedValue(state), onLevel: vi.fn().mockResolvedValue(state) } }
const books: PlayLibraryBook[] = [KIDS_COURSES[0], KIDS_COURSES[5]].map(c => ({ courseId: c.id, revision: c.revision, activity: c.activities.find(a => a.kind === 'book')! }))
let root: Root, host: HTMLDivElement
const play = vi.fn(), stop = vi.fn(), close = vi.fn()
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.open = true }); vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.open = false }) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
async function render(b = bindings(), key = 'child-a') { await act(async () => root.render(<PlayLibrary key={key} books={books} canRead play={play} stop={stop} onClose={close} expansion={b} bookReadCounts={{ 'sun-moon': 3, colors: 1 }} />)) }
function button(label: string) { const b = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label); if (!b) throw new Error(`Missing ${label}`); return b }
async function click(label: string) { await act(async () => button(label).click()) }
async function search(value: string) { const input = host.querySelector('input')!; const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; await act(async () => { setter.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })) }) }
const favoriteLabel = (index: number, selected = false) => `${books[index].activity.pages[0].imageAlt} ${selected ? '즐겨찾기 해제' : '즐겨찾기'}`
describe('expanded independent library', () => {
  it('renders actual server read counts and canonical per-book favorites', async () => {
    const b = bindings(); b.state = { ...state, favorites: ['sun-moon'] }
    await render(b)
    expect(host.querySelector('[aria-label="끝까지 읽은 횟수 3번"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="끝까지 읽은 횟수 1번"]')).not.toBeNull()
    expect(button(favoriteLabel(0, true)).getAttribute('aria-pressed')).toBe('true')
    await click('즐겨찾는 그림책 보기'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(1)
    expect(host.querySelector('.play-library-entry')?.getAttribute('data-book')).toBe('sun-moon')
    await click('모든 그림책 보기'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(2)
  })
  it('filters by English case-insensitive words and Korean meanings without recording learning evidence', async () => {
    const b = bindings(); await render(b); await search('BLUE')
    expect(host.querySelectorAll('.kids-library-book')).toHaveLength(1)
    await search('달'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(1)
    expect(host.querySelector('.play-library-entry')?.getAttribute('data-book')).toBe('sun-moon')
    expect(b.onSubmitAssessment).not.toHaveBeenCalled(); expect(play).not.toHaveBeenCalled()
  })
  it('supports text-free picture-topic search and clearing an empty result', async () => {
    await render(); await click('해 그림책 찾기')
    expect(host.querySelectorAll('.kids-library-book')).toHaveLength(1)
    expect(play).toHaveBeenLastCalledWith(books[0].activity.pages[0].words[0].audio)
    await search('does-not-exist'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(0)
    await click('모든 책 다시 보기'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(2)
    expect(host.querySelector('input')?.value).toBe('')
  })
  it('waits for confirmed favorite storage, blocks duplicate clicks and applies the returned state', async () => {
    let resolve!: (value: PlayExpansionState) => void
    const b = bindings(), favorite = vi.fn(() => new Promise<PlayExpansionState>(done => { resolve = done })); b.onFavorite = favorite
    await render(b); await act(async () => { button(favoriteLabel(0)).click(); button(favoriteLabel(0)).click() })
    expect(favorite).toHaveBeenCalledOnce(); expect(favorite).toHaveBeenCalledWith('sun-moon', true)
    expect(button(favoriteLabel(0)).getAttribute('aria-pressed')).toBe('false')
    expect(button(favoriteLabel(1)).disabled).toBe(true)
    await act(async () => resolve({ ...state, favorites: ['sun-moon'] }))
    expect(button(favoriteLabel(0, true)).getAttribute('aria-pressed')).toBe('true')
  })
  it('retries the same favorite intent after an error without optimistic acknowledgement', async () => {
    const b = bindings(), favorite = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...state, favorites: ['colors'] }); b.onFavorite = favorite
    await render(b); await click(favoriteLabel(1))
    expect(host.querySelector('[role="alert"]')).not.toBeNull(); expect(button(favoriteLabel(1)).getAttribute('aria-pressed')).toBe('false')
    await click(favoriteLabel(1)); expect(favorite.mock.calls).toEqual([['colors', true], ['colors', true]])
    expect(button(favoriteLabel(1, true)).getAttribute('aria-pressed')).toBe('true')
  })
  it('opens the filtered book with its own activity and returns to that filtered shelf', async () => {
    await render(); await search('red')
    await act(async () => host.querySelector<HTMLButtonElement>('.kids-library-book')!.click())
    expect(host.querySelector('[aria-label="선택한 그림책"]')?.getAttribute('data-activity')).toBe(books[1].activity.id)
    expect(stop).toHaveBeenCalled(); expect(play).toHaveBeenLastCalledWith(books[1].activity.instructionAudio)
    await click('그림책 다시 책장으로'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(1)
    expect(host.querySelector('input')?.value).toBe('red')
  })
  it('keeps profiles favorite state separated across child-keyed boundaries', async () => {
    const a = bindings(); a.state = { ...state, favorites: ['sun-moon'] }
    await render(a); await click('즐겨찾는 그림책 보기'); expect(host.querySelectorAll('.kids-library-book')).toHaveLength(1)
    const b = bindings(); b.childId = 'child-b'; b.state = { ...state, favorites: ['colors'] }
    await render(b, 'child-b'); await click('즐겨찾는 그림책 보기')
    expect(host.querySelector('.play-library-entry')?.getAttribute('data-book')).toBe('colors')
  })
  it('ignores a stale favorite response after closing the library', async () => {
    let resolve!: (value: PlayExpansionState) => void
    const b = bindings(); b.onFavorite = vi.fn(() => new Promise(done => { resolve = done }))
    await render(b); await click(favoriteLabel(0)); await act(async () => root.render(null)); await act(async () => resolve({ ...state, favorites: ['sun-moon'] }))
    expect(host.textContent).toBe(''); expect(play).not.toHaveBeenCalled()
  })
})
