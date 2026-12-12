// apps/web/src/components/kids/__tests__/play-story-theater.test.tsx
// @vitest-environment happy-dom
import { flatArt } from '@/lib/play-content/flat-art'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { PlayStoryTheater } from '../PlayStoryTheater'
import { PLAY_PICNIC_STORY, PLAY_STORIES } from '@/lib/play-content/stories'
const mocks = vi.hoisted(() => ({ start: vi.fn(), cancel: vi.fn(), stopRecording: vi.fn(), status: 'idle', recording: null as string | null }))
vi.mock('../useVoiceRecorder', () => ({ useVoiceRecorder: () => ({ status: mocks.status, recording: mocks.recording, start: mocks.start, cancel: mocks.cancel, stopRecording: mocks.stopRecording }) }))
let root: Root, host: HTMLDivElement
const play = vi.fn(), stop = vi.fn(), exit = vi.fn(), fallback = vi.fn(), capture = vi.fn()
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); mocks.status = 'idle'; mocks.recording = null; mocks.start.mockResolvedValue(undefined); host = document.createElement('div'); document.body.append(host); root = createRoot(host); vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {}); vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks() })
async function render() { await act(async () => root.render(<PlayStoryTheater play={play} stop={stop} onExit={exit} onFallback={fallback} onCaptureChange={capture} />)) }
function button(label: string) { const b = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label); if (!b) throw new Error(`Missing ${label}`); return b }
async function click(label: string) { await act(async () => button(label).click()) }
describe('original picture-story theater is exposure, not a quiz', () => {
  it('uses the selected story artwork, labels, audio and actual scene count', async () => {
    const story = { ...PLAY_STORIES[1], scenes: PLAY_STORIES[1].scenes.slice(0, 2) }
    await act(async () => root.render(<PlayStoryTheater story={story} play={play} stop={stop} onExit={exit} />))
    expect(host.querySelector('img')?.getAttribute('src')).toBe(flatArt(story.image))
    expect(host.querySelector('.play-story-lines')).toBeNull()
    await click(`${story.title} 이야기 시작`); expect(play).toHaveBeenLastCalledWith(story.scenes[0].audio)
    await click('다음 이야기 장면')
    expect(host.querySelector('.play-story-dots')?.getAttribute('aria-label')).toBe('2개 장면 중 2번째')
    expect(button('이야기를 마치고 홈으로')).toBeTruthy()
  })
  it('opens the real authored scene without autoplay or visible text in listening mode', async () => {
    await render()
    expect(play).not.toHaveBeenCalled()
    expect(host.querySelector('img')?.getAttribute('src')).toBe('/kids/media/expansion/story-picnic.svg')
    expect(host.querySelector('img')?.getAttribute('alt')).toBe(PLAY_PICNIC_STORY.scenes[0].description)
    expect(host.querySelector('.play-story-captions')).toBeNull()
    expect(host.querySelector('.play-story-lines path')).not.toBeNull()
    expect(button('핍의 소풍 이야기 시작')).toBeDefined()
  })
  it('uses different narrative art/audio at each of four scenes and exits without grading', async () => {
    await render(); await click('핍의 소풍 이야기 시작')
    expect(play).toHaveBeenLastCalledWith(PLAY_PICNIC_STORY.scenes[0].audio)
    for (let i = 1; i < 4; i++) { await click('다음 이야기 장면'); expect(play).toHaveBeenLastCalledWith(PLAY_PICNIC_STORY.scenes[i].audio); expect(host.querySelector('img')?.getAttribute('alt')).toBe(PLAY_PICNIC_STORY.scenes[i].description) }
    expect(host.querySelector('img')?.getAttribute('style')).toContain('left: -100%')
    await click('이야기를 마치고 홈으로')
    expect(exit).toHaveBeenCalledOnce()
    expect(host.textContent).not.toMatch(/점수|정답|폭죽/)
  })
  it('supports back and replay without an attempt or progress receipt', async () => {
    const request = vi.spyOn(globalThis, 'fetch')
    await render(); await click('다음 이야기 장면'); await click('이전 이야기 장면'); await click('이 장면 이야기 다시 듣기')
    expect(play).toHaveBeenLastCalledWith(PLAY_PICNIC_STORY.scenes[0].audio)
    expect(button('이전 이야기 장면').disabled).toBe(true)
    expect(request).not.toHaveBeenCalled()
  })
  it('shows only the current V0 English words in optional captions and speaks tapped words', async () => {
    await render(); await click('낱말 자막과 함께 듣기')
    expect(host.querySelector('.play-story-captions')?.textContent).toBe('sunbag')
    await click('bag 소리 듣기')
    expect(play).toHaveBeenLastCalledWith(PLAY_PICNIC_STORY.scenes[0].words[1].audio)
    expect(button('bag 소리 듣기').dataset.active).toBe('true')
    await click('다음 이야기 장면')
    expect(host.querySelector('.play-story-captions')?.textContent).toBe('raintree')
    await click('그림과 소리로 듣기')
    expect(host.querySelector('.play-story-captions')).toBeNull()
  })
  it('shows complete authored captions without invented word-audio controls when disabled and reports actual mode changes', async () => {
    const mode = vi.fn()
    const story = { ...PLAY_STORIES[1], scenes: PLAY_STORIES[1].scenes.map(scene => ({ ...scene, caption: 'Bread. Cup.', words: [] })) }
    await act(async () => root.render(<PlayStoryTheater story={story} captionWordPlayback={false} play={play} stop={stop} onExit={exit} onModeChange={mode} />))
    await click('낱말 자막과 함께 듣기')
    expect(host.querySelector('.play-story-captions')?.textContent).toBe('Bread. Cup.')
    expect(host.querySelector('.play-story-captions button')).toBeNull()
    expect(play).not.toHaveBeenCalled(); expect(mode).toHaveBeenLastCalledWith('captions')
    await click('장면을 따라 말하기'); expect(mode).toHaveBeenLastCalledWith('repeat')
    await click('그림과 소리로 듣기'); expect(mode).toHaveBeenLastCalledWith('listen')
  })
  it('keeps final-scene home blocked while a local recording is active', async () => {
    await render()
    for (let index = 1; index < 4; index++) await click('다음 이야기 장면')
    await click('장면을 따라 말하기')
    await act(async () => { button('장면 속 낱말 내 목소리로 말하기').click(); button('이야기를 마치고 홈으로').click() })
    expect(exit).not.toHaveBeenCalled()
    mocks.status = 'recording'; await render()
    expect(button('이야기를 마치고 홈으로').disabled).toBe(true)
    await click('이야기를 마치고 홈으로'); expect(exit).not.toHaveBeenCalled()
  })
  it('reports repeat interaction only after local replay ends or explicit microphone-free confirmation', async () => {
    const repeated = vi.fn()
    const renderWithRepeat = async () => { await act(async () => root.render(<PlayStoryTheater play={play} stop={stop} onExit={exit} onRepeatInteraction={repeated} />)) }
    await renderWithRepeat(); await click('장면을 따라 말하기'); expect(repeated).not.toHaveBeenCalled()
    mocks.status = 'ready'; mocks.recording = 'blob:local-only'; await renderWithRepeat()
    await click('내 목소리 다시 듣기'); expect(repeated).not.toHaveBeenCalled()
    await act(async () => host.querySelector('audio')!.dispatchEvent(new Event('ended')))
    expect(repeated).toHaveBeenLastCalledWith('local_replay')
    mocks.status = 'unavailable'; mocks.recording = null; await renderWithRepeat()
    expect(repeated).toHaveBeenCalledOnce()
    await click('마이크 없이 따라 말하기 확인')
    expect(repeated).toHaveBeenLastCalledWith('without_microphone'); expect(repeated).toHaveBeenCalledTimes(2)
  })
  it('cancels local recording and stops prior audio on mode and scene changes', async () => {
    await render(); await click('장면을 따라 말하기'); await click('낱말 자막과 함께 듣기'); await click('다음 이야기 장면')
    expect(mocks.cancel).toHaveBeenCalledTimes(3)
    expect(stop).toHaveBeenCalledTimes(3)
  })
  it('blocks batched recording starts and model/navigation clicks while capture is pending', async () => {
    await render(); await click('장면을 따라 말하기'); play.mockClear()
    await act(async () => { button('장면 속 낱말 내 목소리로 말하기').click(); button('장면 속 낱말 내 목소리로 말하기').click(); button('다음 이야기 장면').click(); button('낱말 자막과 함께 듣기').click() })
    expect(mocks.start).toHaveBeenCalledOnce()
    expect(play).not.toHaveBeenCalled()
    expect(host.querySelector('.play-story-theater')?.getAttribute('data-mode')).toBe('repeat')
    expect(host.querySelector('.play-story-dots')?.getAttribute('aria-label')).toContain('1번째')
    mocks.status = 'requesting'; await render()
    expect(button('다음 이야기 장면').disabled).toBe(true)
    expect(button('이 장면 이야기 다시 듣기').disabled).toBe(true)
    await click('마이크 요청 취소'); expect(mocks.cancel).toHaveBeenCalled()
  })
  it.each(['requesting', 'finalizing'])('keeps %s cancellable and exposes no playback race', async status => {
    await render(); await click('장면을 따라 말하기'); mocks.status = status; await render()
    expect(button('그림과 소리로 듣기').disabled).toBe(true)
    await click(status === 'requesting' ? '마이크 요청 취소' : '녹음 준비 취소')
    expect(capture).toHaveBeenLastCalledWith(false)
  })
  it('stops capture without producing a pronunciation score or server request', async () => {
    const request = vi.spyOn(globalThis, 'fetch')
    await render(); await click('장면을 따라 말하기'); mocks.status = 'recording'; await render(); await click('내 목소리 녹음 멈추기')
    expect(mocks.stopRecording).toHaveBeenCalledOnce()
    expect(request).not.toHaveBeenCalled()
    expect(exit).not.toHaveBeenCalled()
  })
  it('does not strand unsupported-microphone users behind the capture lock', async () => {
    await render(); await click('장면을 따라 말하기'); await click('장면 속 낱말 내 목소리로 말하기')
    mocks.status = 'unavailable'; await render()
    expect(button('다음 이야기 장면').disabled).toBe(false)
    await click('다음 이야기 장면')
    expect(play).toHaveBeenLastCalledWith(PLAY_PICNIC_STORY.scenes[1].audio)
    expect(capture).toHaveBeenLastCalledWith(false)
  })
  it('plays a local-only blob and recovers a local playback failure', async () => {
    await render(); await click('장면을 따라 말하기'); mocks.status = 'ready'; mocks.recording = 'blob:private-local-recording'; await render()
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error('blocked playback'))
    await click('내 목소리 다시 듣기')
    expect(host.querySelector('audio')?.getAttribute('src')).toBe('blob:private-local-recording')
    expect(button('내 목소리 재생 다시 시도')).toBeDefined()
    await click('내 목소리 재생 다시 시도')
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2)
  })
  it('shows explicit art retry and invokes legacy-book fallback only on request', async () => {
    await render(); await act(async () => host.querySelector('img')!.dispatchEvent(new Event('error')))
    expect(button('이야기 그림 다시 불러오기')).toBeDefined()
    expect(fallback).not.toHaveBeenCalled()
    await click('이야기 그림 다시 불러오기')
    expect(host.querySelector('img')).not.toBeNull()
    await act(async () => host.querySelector('img')!.dispatchEvent(new Event('error')))
    await click('준비된 다른 그림책 보기'); expect(fallback).toHaveBeenCalledOnce()
  })
  it('stops local replay and model audio when the page is hidden', async () => {
    await render(); await act(async () => window.dispatchEvent(new Event('pagehide')))
    expect(stop).toHaveBeenCalled()
  })
  it('keeps low motion as fades, with no moving rain/cloud transforms', () => {
    const css = readFileSync('src/components/kids/play-story-theater.css', 'utf8')
    expect(css).toContain('@media(prefers-reduced-motion:reduce)')
    expect(css).toContain('.play-story-rain,.play-story-cloud{animation-name:play-story-glow}')
    expect(css).toContain('transform:none')
    expect(css).not.toContain('animation:none')
  })
})
