// apps/web/src/components/kids/papercut/__tests__/paper-meet-more.test.tsx
// @vitest-environment happy-dom
// 오린 종이 미리 만나기 — GuideStoryMeet 과 같은 소리·같은 onDone · 한 권 더 종이 판 — 기본 판과 같은 단추·라벨·onPick.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PaperStoryMeet } from '../PaperStoryMeet'
import { PlayMoreBooks } from '../../PlayMoreBooks'
import type { StoryMeetWord } from '@/lib/play-content/story-meet'
import type { TodayBookPick } from '@/lib/play-content/book-reads'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement | null = null
let root: Root | null = null
afterEach(() => { act(() => root?.unmount()); host?.remove(); host = null; root = null })
const pages = [0, 1, 2].map(i => ({ image: `p${i}.png`, imageAlt: `쪽 ${i}` }))
const w = (word: string, over: Partial<StoryMeetWord> = {}): StoryMeetWord => ({ word, gatePassed: true, abstract: false, bookCount: 1, sound: `${word}.mp3`, picture: `${word}.png`, ...over })
const btn = (text: RegExp) => [...host!.querySelectorAll('button')].find(b => text.test(b.textContent ?? '') || text.test(b.getAttribute('aria-label') ?? '') || text.test(b.querySelector('img')?.alt ?? ''))!
const mount = async (el: JSX.Element) => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(el)) }

describe('PaperStoryMeet', () => {
  it('plays each word once on arrival and walks to the book', async () => {
    const play = vi.fn(); const onDone = vi.fn()
    await mount(<PaperStoryMeet words={[w('loom'), w('shuttle')]} pages={pages} play={play} onDone={onDone} />)
    expect(play).toHaveBeenLastCalledWith('loom.mp3')
    expect(play).toHaveBeenCalledTimes(1)
    await act(async () => btn(/다음 낱말/).click())
    expect(play).toHaveBeenLastCalledWith('shuttle.mp3')
    const last = btn(/책 읽으러/)
    expect(last.classList.contains('guide-next')).toBe(true)
    await act(async () => last.click())
    expect(onDone).toHaveBeenCalledTimes(1)
  })
  it('hornbird replays the word clip; English word is lang=en with its picture', async () => {
    const play = vi.fn()
    await mount(<PaperStoryMeet words={[w('loom')]} pages={pages} play={play} onDone={vi.fn()} />)
    await act(async () => btn(/낱말 듣기/).click())
    expect(play).toHaveBeenCalledTimes(2)
    expect(play).toHaveBeenLastCalledWith('loom.mp3')
    expect(host!.querySelector('h2')!.getAttribute('lang')).toBe('en')
    expect(host!.querySelector('.pc-cutword')!.getAttribute('lang')).toBe('en')
    expect(host!.querySelector('.pm-picture')!.getAttribute('alt')).toBe('loom')
    expect(host!.querySelectorAll('.pm-leaf')).toHaveLength(1)
  })
  it('abstract word: must pick a scene, then shows the right one without scoring', async () => {
    await mount(<PaperStoryMeet words={[w('kind', { abstract: true, picture: null, scenePage: 1 })]} pages={pages} play={vi.fn()} onDone={vi.fn()} />)
    expect(btn(/책 읽으러/).disabled).toBe(true)
    await act(async () => btn(/쪽 2/).click())
    expect(host!.querySelector('[role=status]')!.textContent).toContain('표시한 장면')
    expect(host!.querySelector('[data-scene] img')!.getAttribute('alt')).toBe('쪽 1')
    expect(btn(/책 읽으러/).disabled).toBe(false)
  })
  it('no sound clip: hornbird off, no device voice, picture only', async () => {
    const play = vi.fn()
    await mount(<PaperStoryMeet words={[w('loom', { sound: null })]} pages={pages} play={play} onDone={vi.fn()} />)
    expect(btn(/낱말 듣기/).disabled).toBe(true)
    await act(async () => btn(/낱말 듣기/).click())
    expect(play).not.toHaveBeenCalled()
    expect(host!.querySelector('.pm-picture')!.getAttribute('src')).toBe('loom.png')
  })
  it('empty list finishes immediately', async () => {
    const onDone = vi.fn()
    await mount(<PaperStoryMeet words={[]} pages={pages} play={vi.fn()} onDone={onDone} />)
    expect(onDone).toHaveBeenCalled()
  })
  it('names come first, are not counted, and no word sound plays until they are passed', async () => {
    const play = vi.fn()
    await mount(<PaperStoryMeet words={[w('loom')]} names={['Akku', 'Pune']} pages={pages} play={play} onDone={vi.fn()} />)
    expect(host!.querySelectorAll('.pm-names li')).toHaveLength(2)
    expect(play).not.toHaveBeenCalled()
    await act(async () => btn(/낱말 만나러/).click())
    expect(host!.querySelector('.pm-count')!.textContent).toBe('1 / 1')
    expect(play).toHaveBeenLastCalledWith('loom.mp3')
  })
  it('names only: finish after the names', async () => {
    const onDone = vi.fn()
    await mount(<PaperStoryMeet words={[]} names={['Akku']} pages={pages} play={vi.fn()} onDone={onDone} />)
    expect(onDone).not.toHaveBeenCalled()
    await act(async () => btn(/책 읽으러/).click())
    expect(onDone).toHaveBeenCalled()
  })
})

const pick = (id: string, title: string): TodayBookPick => ({
  book: { id, title, level: 1, cover: '/kids/media/test/cover.webp', pages: [] } as unknown as TodayBookPick['book'],
  coverage: 0.97, mode: 'aloud', independentEligible: false, levelShortage: false,
})
const books = [pick('one', 'Big Sun'), pick('two', 'Red Hat')]
const labels = () => [...host!.querySelectorAll('button')].map(b => [b.getAttribute('data-more-book'), b.getAttribute('aria-label')])

describe('PlayMoreBooks paper', () => {
  it('paper: same buttons and labels as classic, calls onPick', async () => {
    const load = async () => ({ picks: books, remainingSeconds: 120 })
    await mount(<PlayMoreBooks load={load} bookmarkId="two" onPick={vi.fn()} />)
    const classic = labels()
    act(() => root?.unmount()); host?.remove()
    const onPick = vi.fn()
    await mount(<PlayMoreBooks load={load} bookmarkId="two" onPick={onPick} paper />)
    expect(labels()).toEqual(classic)
    expect(classic).toEqual([['one', 'Big Sun 읽기'], ['two', 'Red Hat, 책갈피에서 이어 읽기']])
    expect(host!.querySelector('.pm-more')).not.toBeNull()
    expect(host!.querySelector('#kids-more-books-title')!.textContent).toContain('One more book?')
    await act(async () => (host!.querySelector('[data-more-book=two]') as HTMLButtonElement).click())
    expect(onPick).toHaveBeenCalledWith(books[1], 120)
  })
  it('classic stays classic (no paper classes)', async () => {
    await mount(<PlayMoreBooks load={async () => ({ picks: books, remainingSeconds: null })} bookmarkId={null} onPick={vi.fn()} />)
    expect(host!.querySelector('.pm-more, .pm-book')).toBeNull()
    expect(host!.querySelectorAll('.kids-complete-choice')).toHaveLength(2)
  })
  it('paper: nothing to pick draws nothing', async () => {
    await mount(<PlayMoreBooks load={async () => ({ picks: [], remainingSeconds: 0 })} bookmarkId={null} onPick={vi.fn()} paper />)
    expect(host!.innerHTML).toBe('')
  })
})
