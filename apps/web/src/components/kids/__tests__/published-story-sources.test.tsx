// apps/web/src/components/kids/__tests__/published-story-sources.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlaySpaces } from '../PlaySpaces'
import { PlayMagazine } from '../PlayMagazine'
import { PLAY_PICNIC_STORY, type PlayStory } from '@/lib/play-content/stories'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: 'idle', recording: null, cancel: vi.fn(), start: vi.fn(), stopRecording: vi.fn() }) }))
const current: PlayStory = { ...PLAY_PICNIC_STORY, title: 'Current revision', revision: 2, image: '/api/kids/story-media?current=image', captionWordPlayback: false, sourceWords: ['sun', 'bag'], scenes: PLAY_PICNIC_STORY.scenes.map((scene, index) => ({ ...scene, words: [], audio: `/api/kids/story-media?current=scene-${index + 1}` })) }
const play = vi.fn(), stop = vi.fn(), close = vi.fn()
let host: HTMLDivElement, root: Root
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  HTMLDialogElement.prototype.showModal = function () { this.open = true }; HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks() })
const words = [...PLAY_PICNIC_STORY.scenes[0].words]
function click(label: string) { act(() => { const button = host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`); if (!button) throw new Error(label); button.click() }) }
describe('server-selected current story sources', () => {
  it('theater uses current media and scene captions without substituting individual word audio', () => {
    act(() => root.render(<PlaySpaces kind="theater" stories={[current]} words={words} books={[]} completedUnitIds={[]} praise={[]} play={play} stop={stop} onClose={close} />))
    expect(host.querySelector('img')?.getAttribute('src')).toBe(current.image)
    click('Current revision 이야기 시작'); expect(play).toHaveBeenLastCalledWith(current.scenes[0].audio)
    click('낱말 자막과 함께 듣기'); expect(host.querySelector('.play-story-captions p')?.textContent).toBe(current.scenes[0].caption)
    expect(host.querySelector('.play-story-captions button')).toBeNull()
  })
  it('explicit empty and unsafe raw source words cannot revive built-in stories', () => {
    const render = (stories: readonly PlayStory[]) => act(() => root.render(<PlaySpaces kind="theater" stories={stories} words={words} books={[]} completedUnitIds={[]} praise={[]} play={play} stop={stop} onClose={close} />))
    render([]); expect(host.querySelector('.play-story-theater')).toBeNull()
    render([{ ...current, sourceWords: ['sun', 'unreviewed'] }]); expect(host.querySelector('.play-story-theater')).toBeNull()
  })
  it('magazine cover and opened theater use the same current revision', () => {
    const issue = { available: true as const, id: 'weekly', from: '2026-12-07', to: '2026-12-13', theme: 'sky', title: 'Week', guideAudio: '/guide.wav', words, story: true, storyId: current.id, books: [], worksheet: null, worksheetStatus: 'unavailable' as const }
    act(() => root.render(<PlayMagazine issue={issue} stories={[current]} books={[]} play={play} stop={stop} onClose={close} onGuardian={close} />))
    expect(host.querySelector('img')?.getAttribute('src')).toBe(current.image)
    click('이번 주 Current revision 이야기'); click('Current revision 이야기 시작')
    expect(play).toHaveBeenLastCalledWith(current.scenes[0].audio)
  })
})
