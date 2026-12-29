// apps/web/src/components/kids/papercut/__tests__/paper-complete.test.tsx
// @vitest-environment happy-dom
// 하루 마침 — 책이 덮이고 도장, 별은 하늘로. 보이는 숫자 둘 이하 · 보이는 한글 0 · 선 아이콘 0(지시 C.4).
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PaperComplete, PaperCompleteEmpty } from '../PaperComplete'
import { PapercutRoot } from '../PapercutRoot'
import type { PaperCompleteProps } from '../contracts'
import type { KidsCourse } from '../../contracts'

const mocks = vi.hoisted(() => ({ sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: mocks.sfx, sfxStep: mocks.sfxStep }))

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const course = { id: 'c-1', revision: 1, activities: [] } as unknown as KidsCourse
function props(over: Partial<PaperCompleteProps> = {}): PaperCompleteProps {
  return { course, wordsToday: 7, wordsNew: 3, bookCover: '/kids/media/test/cover.webp', onHello: vi.fn(), onBook: vi.fn(), homeHref: '/kids', ...over }
}
async function render(p: PaperCompleteProps) { await act(async () => root.render(<PapercutRoot screen="complete"><PaperComplete {...p} /></PapercutRoot>)) }
/** 보이는 글 — 화면 읽기 전용(.pc-sr)과 SVG title 은 뺀다 */
const visibleText = () => [...host.querySelectorAll('*')].filter(el => !el.closest('title') && !el.closest('.pc-sr')).map(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')).join(' ')

describe('PaperComplete — the book closes and the stamp lands', () => {
  it('shows no numbers (counts only in the screen-reader label) and no Korean visible text (first-time labels are English)', async () => {
    await render(props())
    const text = visibleText()
    expect(text.match(/\d+/g)).toBeNull()
    expect(host.querySelector('.pc-complete')?.getAttribute('aria-label')).toContain('7')
    expect(host.querySelector('.pc-complete-count')).toBeNull()
    expect(/[가-힣]/.test(text)).toBe(false)
    expect(text).toContain('Home')
    expect(text).not.toContain('Hello')
    expect(host.querySelector('.lucide')).toBeNull()
  })

  it('says the new-words count only when it is known and above zero (screen-reader label)', async () => {
    await render(props({ wordsNew: null }))
    expect(host.querySelector('.pc-complete')?.getAttribute('aria-label')).not.toContain('처음')
    await render(props({ wordsNew: 0 }))
    expect(host.querySelector('.pc-complete')?.getAttribute('aria-label')).not.toContain('처음')
  })

  it('a sprite-cell cover (island 2 word picture) shows one cell, and its load probe stays hidden even under img display rules (27차)', async () => {
    await render(props({ bookCover: '/kids/media/letter-island/words-01.webp#cell=2,1,4,4' }))
    const cover = host.querySelector<HTMLElement>('.pc-complete-cover[data-cover-cell]')!
    expect(cover).not.toBeNull()
    const cell = cover.querySelector<HTMLElement>('span[aria-hidden]')!
    expect(cell.style.backgroundSize).toBe('400% 400%')
    expect(cell.style.backgroundImage).toContain('words-01.webp')
    expect(cell.style.backgroundImage).not.toContain('#cell')
    const probe = cover.querySelector<HTMLImageElement>('img')!
    expect(probe.style.display).toBe('none')
  })
  it('draws the closing book with the cover, the stamp and stars rising to the sky', async () => {
    await render(props())
    const book = host.querySelector('.pc-complete-book')!
    expect(book.querySelector('[data-papercut-art="OpenBook"]')).not.toBeNull()
    expect(book.querySelector<HTMLImageElement>('.pc-complete-cover img')?.getAttribute('src')).toContain('cover.webp')
    expect(book.querySelector('[data-papercut-art="Stamp"]')).not.toBeNull()
    expect(host.querySelectorAll('.pc-complete-star [data-papercut-art="PaperStar"]')).toHaveLength(3)
  })

  it('buttons are paper objects: hear Pip, reread the book, home through the house; slots are kept', async () => {
    const p = props({ todayBook: <button type="button" aria-label="오늘의 책" />, praise: <button type="button" aria-label="칭찬" /> })
    await render(p)
    const btn = (name: string) => host.querySelector<HTMLElement>(`[aria-label="${name}"]`)!
    await act(async () => btn('Pip 인사 다시 듣기').click())
    expect(p.onHello).toHaveBeenCalledTimes(1)
    expect(btn('Pip 인사 다시 듣기').querySelector('[data-papercut-art="PipFigure"]')).not.toBeNull()
    await act(async () => btn('그림책 다시 읽기').click())
    expect(p.onBook).toHaveBeenCalledTimes(1)
    const home = btn('Pip의 섬으로 돌아가기')
    expect(home.getAttribute('href')).toBe('/kids')
    expect(home.querySelector('[data-papercut-art="PipHouse"]')).not.toBeNull()
    expect(btn('오늘의 책')).not.toBeNull()
    expect(btn('칭찬')).not.toBeNull()
  })

  it('without a book to reread there is no reread button', async () => {
    await render(props({ onBook: null }))
    expect(host.querySelector('[aria-label="그림책 다시 읽기"]')).toBeNull()
  })

  it('pins up to four of the met words of today around the book, with no count tag', async () => {
    const w = (word: string) => ({ word, ko: '낱말', kind: 'shape', value: word, audio: '/a.wav' })
    const met = { id: 'c-2', revision: 1, activities: [
      { id: 'a', kind: 'listen', instruction: '', instructionAudio: '', target: w('sun'), choices: [w('sun'), w('moon')] },
      { id: 'b', kind: 'listen', instruction: '', instructionAudio: '', target: w('star'), choices: [w('star'), w('cat'), w('dog')] },
    ] } as unknown as KidsCourse
    await render(props({ course: met }))
    const tags = [...host.querySelectorAll('.pc-complete-met-word')].map(el => el.getAttribute('data-word'))
    expect(tags).toEqual(['sun', 'moon', 'star', 'cat'])
    expect(visibleText().match(/\d+/g)).toBeNull()
  })
})

describe('PaperCompleteEmpty — nothing done yet', () => {
  it('shows a closed glinting book on a mound, Pip pointing at it and the home house, with no visible text', async () => {
    await act(async () => root.render(<PapercutRoot screen="complete"><PaperCompleteEmpty homeHref="/kids" /></PapercutRoot>))
    expect(host.querySelector('.pc-empty-book.pc-glint [data-papercut-art="ClosedBook"]')).not.toBeNull()
    expect(host.querySelector('.pc-empty-pip [data-pip-state="point"]')).not.toBeNull()
    expect(host.querySelector('a[href="/kids"] [data-papercut-art="PipHouse"]')).not.toBeNull()
    expect(visibleText().trim()).toBe('')
  })
})
