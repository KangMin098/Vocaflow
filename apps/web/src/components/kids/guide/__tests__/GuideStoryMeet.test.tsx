// apps/web/src/components/kids/guide/__tests__/GuideStoryMeet.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GuideStoryMeet } from '../GuideStoryMeet'
import type { StoryMeetWord } from '@/lib/play-content/story-meet'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement | null = null
let root: Root | null = null
afterEach(() => { act(() => root?.unmount()); host?.remove(); host = null; root = null })
const pages = [0, 1, 2].map(i => ({ image: `p${i}.png`, imageAlt: `쪽 ${i}` }))
const w = (word: string, over: Partial<StoryMeetWord> = {}): StoryMeetWord => ({ word, gatePassed: true, abstract: false, bookCount: 1, sound: `${word}.mp3`, picture: `${word}.png`, ...over })
const btn = (text: RegExp) => [...host!.querySelectorAll('button')].find(b => text.test(b.textContent ?? '') || text.test(b.getAttribute('aria-label') ?? '') || text.test(b.querySelector('img')?.alt ?? ''))!
const mount = async (el: JSX.Element) => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root!.render(el)) }

describe('GuideStoryMeet', () => {
  it('plays each word once on arrival and walks to the book', async () => {
    const play = vi.fn(); const onDone = vi.fn()
    await mount(<GuideStoryMeet words={[w('loom'), w('shuttle')]} pages={pages} play={play} onDone={onDone} />)
    expect(play).toHaveBeenLastCalledWith('loom.mp3')
    await act(async () => btn(/다음 낱말/).click())
    expect(play).toHaveBeenLastCalledWith('shuttle.mp3')
    await act(async () => btn(/책 읽으러/).click())
    expect(onDone).toHaveBeenCalledTimes(1)
  })
  it('abstract word: must pick a scene, then shows the right one without scoring', async () => {
    await mount(<GuideStoryMeet words={[w('kind', { abstract: true, picture: null, scenePage: 1 })]} pages={pages} play={vi.fn()} onDone={vi.fn()} />)
    expect(btn(/책 읽으러/).disabled).toBe(true)
    await act(async () => btn(/쪽 2/).click())
    expect(host!.querySelector('[role=status]')!.textContent).toContain('표시한 장면')
    expect(host!.querySelector('[data-scene] img')!.getAttribute('alt')).toBe('쪽 1')
    expect(btn(/책 읽으러/).disabled).toBe(false)
  })
  it('no sound clip: sound button off, no device voice', async () => {
    const play = vi.fn()
    await mount(<GuideStoryMeet words={[w('loom', { sound: null })]} pages={pages} play={play} onDone={vi.fn()} />)
    expect(btn(/낱말 듣기/).disabled).toBe(true)
    expect(play).not.toHaveBeenCalled()
  })
  it('empty list finishes immediately', async () => {
    const onDone = vi.fn()
    await mount(<GuideStoryMeet words={[]} pages={pages} play={vi.fn()} onDone={onDone} />)
    expect(onDone).toHaveBeenCalled()
  })
  it('names come first, are not counted, and no word sound plays until they are passed', async () => {
    const play = vi.fn(); const onDone = vi.fn()
    await mount(<GuideStoryMeet words={[w('loom')]} names={['Akku', 'Pune']} pages={pages} play={play} onDone={onDone} />)
    expect(host!.querySelectorAll('.guide-meet-names li')).toHaveLength(2)
    expect(play).not.toHaveBeenCalled()
    await act(async () => btn(/낱말 만나러/).click())
    expect(host!.querySelector('.guide-meet-count')!.textContent).toBe('1 / 1')
    expect(play).toHaveBeenLastCalledWith('loom.mp3')
  })
  it('names only: finish after the names', async () => {
    const onDone = vi.fn()
    await mount(<GuideStoryMeet words={[]} names={['Akku']} pages={pages} play={vi.fn()} onDone={onDone} />)
    expect(onDone).not.toHaveBeenCalled()
    await act(async () => btn(/책 읽으러/).click())
    expect(onDone).toHaveBeenCalled()
  })
})
