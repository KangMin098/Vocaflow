// apps/web/src/components/kids/__tests__/open-cinema.test.tsx
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import type { PublishedOpenVideoLesson } from '@/lib/play-video-sources/lesson'
import { kidsPropsValid } from '@/lib/analytics/events'

const mocks = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))

import { PlayOpenCinema, RESUME_AFTER_MS, captionTokens, dueStop, formatLength } from '../PlayOpenCinema'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const flush = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await Promise.resolve() }) }
const buttons = () => Array.from(host.querySelectorAll('button'))
/** 보이는 글자 또는 aria-label 이 정확히 같은 단추 */
const button = (name: string | RegExp) => buttons().find(item => {
  const label = item.getAttribute('aria-label') ?? item.textContent?.trim() ?? ''
  return typeof name === 'string' ? label === name : name.test(label)
}) ?? null
const must = <T,>(value: T | null | undefined, what: string): T => { if (!value) throw new Error(`없음: ${what}`); return value }
const click = (name: string | RegExp) => act(() => { must(button(name), String(name)).click() })
const text = () => host.textContent ?? ''
const stopCard = () => host.querySelector<HTMLElement>('.poc-stop')
const credits = () => host.querySelector<HTMLElement>('[data-testid="open-video-credits"]')
const render = async (childId = CHILD) => { act(() => root.render(<PlayOpenCinema childId={childId} />)); await flush() }

const CHILD = '00000000-0000-4000-8000-000000000001'
const lesson = (over: Partial<PublishedOpenVideoLesson> = {}): PublishedOpenVideoLesson => ({
  id: 'lesson-1', slug: 'ov-spring', revision: 1, titleKo: '봄 숲 친구들', sourceName: 'Blender Studio',
  videoUrl: 'https://example.supabase.co/storage/v1/object/public/video/play-open/spring/a.mp4',
  posterUrl: 'https://example.supabase.co/storage/v1/object/public/video/play-open/spring/b.jpg',
  durationSec: 125,
  cues: [
    { id: 'c1', atSec: 0, endSec: 3, caption: 'A cat sits.', words: ['cat'] },
    { id: 'c2', atSec: 3, endSec: 5, caption: 'The dog runs!', words: ['dog'], stop: { prompt: '누가 뛰어요?', choices: ['cat', 'dog', 'bird'], answer: 'dog' } },
    { id: 'c3', atSec: 6, endSec: 9, caption: 'I see a red ball.', words: ['red', 'ball'], stop: { prompt: '무엇이 보여요?', choices: ['ball', 'cup', 'hat'], answer: 'ball' } },
  ],
  credits: '(CC) Blender Foundation | studio.blender.org\nSpring — Andy Goralczyk',
  lessonSha256: 'a'.repeat(64),
  ...over,
})

function respond(body: unknown, ok = true) {
  const fetchMock = vi.fn().mockResolvedValue({ ok, json: () => Promise.resolve(body) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function video(): HTMLVideoElement { return host.querySelector('video') as HTMLVideoElement }
function at(element: HTMLVideoElement, seconds: number, type: 'timeupdate' | 'seeked' | 'ended' = 'timeupdate') {
  Object.defineProperty(element, 'currentTime', { configurable: true, writable: true, value: seconds })
  act(() => { element.dispatchEvent(new Event(type)) })
}

async function openPlayer() {
  await render()
  click(/봄 숲 친구들 영상 보기/)
  return video()
}

let play: MockInstance<[], Promise<void>>, pause: MockInstance<[], void>
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  mocks.track.mockReset()
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers() })

describe('open cinema pure helpers', () => {
  it('fires a stop when playback crosses or lands just after the stop point, never for far jumps or fired stops', () => {
    const { cues } = lesson()
    expect(dueStop(cues, new Set(), 4.5, 4.79)).toBeNull()
    expect(dueStop(cues, new Set(), 4.5, 4.8)?.id).toBe('c2')
    expect(dueStop(cues, new Set(), 3.9, 5.4)?.id).toBe('c2') // coarse timeupdate granularity
    expect(dueStop(cues, new Set(), 0, 5.5)?.id).toBe('c2') // seeked landing right after
    expect(dueStop(cues, new Set(), 0, 30)).toBeNull() // skipped far ahead
    expect(dueStop(cues, new Set(['c2']), 4.5, 5)).toBeNull()
    expect(dueStop(cues, new Set(['c2']), 8.5, 9)?.id).toBe('c3')
  })
  it('formats length and marks learning words in caption tokens', () => {
    expect(formatLength(125)).toBe('2분 5초')
    expect(formatLength(45)).toBe('45초')
    expect(formatLength(120)).toBe('2분')
    expect(captionTokens('The dog runs!', ['dog'])).toEqual([{ text: 'The', word: null }, { text: 'dog', word: 'dog' }, { text: 'runs!', word: null }])
  })
  it('allows only the closed open-video actions in kids analytics', () => {
    for (const action of ['open_video_open', 'open_video_right', 'open_video_retry', 'open_video_complete']) expect(kidsPropsValid('kids_action', { action, activity: 'none' })).toBe(true)
    expect(kidsPropsValid('kids_action', { action: 'open_video_open', activity: 'none', title: '봄 숲 친구들' })).toBe(false)
  })
  it('keeps tile text colors and sizes above the kids-root globals (h3 ink, button font/color inherit)', () => {
    // 실화면(2026-12-13): 「.kids-root button { font: inherit; color: inherit }」·「.kids-root h3 { color }」(0,1,1)이
    // 클래스 하나짜리 규칙을 덮어 흰 단추 위 흰 글자·남보라 판 위 남색 제목이 됐다. 바탕 규칙은 .poc 아래(0,2,0)여야 한다.
    const css = readFileSync(join(__dirname, '../play-open-cinema.css'), 'utf8')
    const rule = (selector: string) => css.split('\n').find(line => line.startsWith(`${selector} {`)) ?? ''
    for (const name of ['poc-heading', 'poc-button', 'poc-card', 'poc-choice', 'poc-play']) {
      expect(rule(`.${name}`), `.${name} 를 .poc 없이 두면 전역 규칙에 진다`).toBe('')
      expect(rule(`.poc .${name}`)).toMatch(/color:/)
    }
    for (const name of ['poc-button', 'poc-choice']) expect(rule(`.poc .${name}`)).toMatch(/font: inherit; font-size:[^;]+; font-weight: 900/)
    // 틀린 뒤의 힌트 자막만 멈춤 막 위로 — 맞힌 뒤에는 「바로 이어 보기」를 가리면 안 된다.
    expect(css).toMatch(/\.poc-stage:has\(\.poc-stop\[data-state="wrong"\]\) \.poc-caption \{ z-index: 3; pointer-events: none; \}/)
    expect(css).not.toMatch(/\.poc-stage:has\(\.poc-stop\) \.poc-caption/)
    // 가로 패드: 무대 너비가 영상 고유 크기(메타데이터 전 0)에 기대면 무대가 0×0 으로 접힌다.
    expect(css).not.toMatch(/\.poc-stage \{[^}]*width: auto/)
    expect(css).toMatch(/\.poc-stage \{ max-height: 58dvh; width: min\(100%, calc\(58dvh \* 16 \/ 9\)\); \}/)
  })
})

describe('PlayOpenCinema shelf states', () => {
  it('fetches the child catalog without cache and shows poster cards with title, source and length', async () => {
    const fetchMock = respond({ status: 'ok', lessons: [lesson()] })
    await render()
    const card = must(button('봄 숲 친구들 영상 보기, Blender Studio, 2분 5초, 멈춤 질문 2개'), 'poster card')
    expect(card.textContent).toContain('봄 숲 친구들')
    expect(card.textContent).toContain('Blender Studio')
    expect(card.textContent).toContain('2분 5초')
    expect(card.querySelector('img')?.getAttribute('src')).toBe(lesson().posterUrl)
    expect(fetchMock).toHaveBeenCalledWith(`/api/kids/open-videos?childId=${CHILD}`, { cache: 'no-store' })
  })
  it('separates unavailable from empty and retries on request', async () => {
    const fetchMock = respond({ status: 'unavailable', lessons: [] })
    await render()
    expect(text()).toContain('지금은 영상을 불러오지 못했어요')
    expect(text()).not.toContain('아직 영상이 없어요')
    fetchMock.mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ status: 'ok', lessons: [] }) })
    click('다시 해 보기'); await flush()
    expect(text()).toContain('아직 영상이 없어요')
    expect(text()).not.toContain('지금은 영상을 불러오지 못했어요')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it.each([
    ['network failure', () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline'))) }, '지금은 영상을 불러오지 못했어요'],
    ['HTTP error', () => { respond({ status: 'ok', lessons: [lesson()] }, false) }, '지금은 영상을 불러오지 못했어요'],
    ['malformed lessons', () => { respond({ status: 'ok', lessons: [{ id: 'x' }] }) }, '아직 영상이 없어요'],
  ])('handles %s safely', async (_label, arrange, message) => {
    arrange()
    await render()
    expect(text()).toContain(message)
    expect(host.querySelector('video')).toBeNull()
  })
})

describe('PlayOpenCinema player', () => {
  beforeEach(() => { respond({ status: 'ok', lessons: [lesson()] }) })

  it('opens with focus on the big play button and shows the current caption with learning words marked', async () => {
    // 가로 패드에서 극장 창이 맨 위에 머물러 재생 단추가 화면 밖에 남던 실화면 결함 — 플레이어 전체를 창 안으로 끌어온다.
    if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = () => undefined
    const scrolledOn: Element[] = []
    const scrolled = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: Element) { scrolledOn.push(this) })
    const element = await openPlayer()
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'open_video_open', activity: 'none' } })
    expect(element.hasAttribute('playsinline')).toBe(true)
    expect(element.getAttribute('preload')).toBe('metadata')
    expect(element.getAttribute('poster')).toBe(lesson().posterUrl)
    expect(element.getAttribute('src')).toBe(lesson().videoUrl)
    expect(document.activeElement).toBe(button('영상 보기'))
    click('영상 보기')
    expect(play).toHaveBeenCalledTimes(1)
    expect(button('잠깐 멈추기')).not.toBeNull()
    expect(scrolledOn[0]).toBe(host.querySelector('.poc-player'))
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' })
    at(element, 1)
    expect(host.querySelector('.poc-chip[data-learn]')?.textContent).toBe('cat')
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe('A cat sits.')
    click('잠깐 멈추기')
    expect(pause).toHaveBeenCalled()
    expect(button('영상 보기')).not.toBeNull()
  })

  it('stops once per viewing, accepts a retry after a wrong pick, celebrates and resumes', async () => {
    const element = await openPlayer()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    click('영상 보기')
    at(element, 4.5)
    expect(stopCard()).toBeNull()
    at(element, 4.85)
    const card = must(stopCard(), 'stop card')
    expect(card.getAttribute('role')).toBe('group')
    expect(card.textContent).toContain('누가 뛰어요?')
    expect(document.activeElement).toBe(card)
    expect(pause).toHaveBeenCalled()
    expect(host.querySelector('.poc-caption')).toBeNull() // 장면을 보고 고르도록 자막을 감춘다
    expect(['cat', 'dog', 'bird'].map(word => button(word)?.getAttribute('lang'))).toEqual(['en', 'en', 'en'])
    at(element, 4.9) // 멈춘 동안 늦게 온 timeupdate 가 같은 질문을 다시 열지 않는다
    expect(host.querySelectorAll('.poc-stop')).toHaveLength(1)

    click('cat')
    expect(text()).toContain('괜찮아요. 자막에서 별이 붙은 낱말을 보고 다시 골라 봐요.')
    expect(host.querySelector('.poc-chip[data-answer]')?.textContent).toBe('dog')
    expect(must(button('cat, 다시 골라 봐요'), 'tried').disabled).toBe(false)
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'open_video_retry', activity: 'none' } })

    play.mockClear()
    click('dog')
    expect(text()).toContain('맞았어요! 영상이 다시 움직여요.')
    expect(document.activeElement).toBe(button('바로 이어 보기'))
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'open_video_right', activity: 'none' } })
    act(() => { vi.advanceTimersByTime(RESUME_AFTER_MS) })
    expect(stopCard()).toBeNull()
    expect(play).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(button('잠깐 멈추기'))
    expect(host.querySelector('[aria-label="멈춤 질문 2개 중 1개 맞힘"]')).not.toBeNull()

    // 10초 뒤로 → 같은 장면을 다시 지나도 이번 보기에서 이미 본 질문은 다시 멈추지 않는다
    click('다시 보기, 10초 뒤로')
    expect(element.currentTime).toBe(0)
    at(element, 4.6); at(element, 4.9); at(element, 5.2)
    expect(stopCard()).toBeNull()
  })

  it('shows credits verbatim with the source at the end and offers a fresh viewing', async () => {
    const element = await openPlayer()
    click('영상 보기')
    at(element, 4.85)
    click('dog'); click('바로 이어 보기')
    at(element, 8.9)
    expect(stopCard()?.textContent).toContain('무엇이 보여요?')
    click('ball'); click('바로 이어 보기')
    Object.defineProperty(element, 'duration', { configurable: true, value: 125 })
    at(element, 125, 'ended')
    const heading = must(host.querySelector('.poc-credits-heading'), 'credits heading')
    expect(heading.textContent).toBe('만든 사람들')
    expect(document.activeElement).toBe(heading)
    expect(credits()?.textContent).toBe(lesson().credits)
    expect(host.querySelector('.poc-credits-source dt')?.textContent).toBe('출처')
    expect(host.querySelector('.poc-credits-source dd')?.textContent).toBe('Blender Studio')
    expect(text()).toContain('끝까지 봤어요! 멈춤 질문 2개 중 2개를 맞혔어요.')
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'open_video_complete', activity: 'none' } })

    click('처음부터 다시 보기')
    expect(element.currentTime).toBe(0)
    expect(credits()).toBeNull()
    at(element, 4.85)
    expect(stopCard()?.textContent).toContain('누가 뛰어요?') // 새 보기에서는 다시 묻는다
  })

  it('asks a stop at the very end before the credits', async () => {
    respond({ status: 'ok', lessons: [lesson({ durationSec: 9 })] })
    const element = await openPlayer()
    click('영상 보기')
    at(element, 4.85)
    click('dog'); click('바로 이어 보기')
    Object.defineProperty(element, 'duration', { configurable: true, value: 9 })
    at(element, 9, 'ended')
    expect(stopCard()?.textContent).toContain('무엇이 보여요?')
    expect(credits()).toBeNull()
    click('ball'); click('바로 이어 보기')
    expect(credits()?.textContent).toBe(lesson().credits)
  })

  it('keeps the credits reachable mid-video and returns to the player', async () => {
    const element = await openPlayer()
    at(element, 1)
    click('만든 사람들')
    expect(document.activeElement).toBe(host.querySelector('.poc-credits-heading'))
    expect(credits()?.textContent).toContain('Blender Foundation')
    expect(mocks.track).not.toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'open_video_complete', activity: 'none' } })
    click('영상으로 돌아가기')
    expect(credits()).toBeNull()
    expect(document.activeElement).toBe(button('영상 보기'))
  })

  it('does not auto-resume behind the credits after a correct answer', async () => {
    const element = await openPlayer()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    click('영상 보기')
    at(element, 4.85)
    click('dog')
    play.mockClear()
    click('만든 사람들')
    act(() => { vi.advanceTimersByTime(RESUME_AFTER_MS * 2) })
    expect(play).not.toHaveBeenCalled()
    expect(credits()).not.toBeNull()
    click('영상으로 돌아가기')
    expect(document.activeElement).toBe(stopCard())
  })

  it('reports a video that cannot open and keeps choices to retry or leave', async () => {
    const element = await openPlayer()
    act(() => { element.dispatchEvent(new Event('error')) })
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('영상을 열 수 없어요')
    expect(must(button('영상 보기'), 'play').disabled).toBe(true)
    expect(button('만든 사람들')).not.toBeNull()
    const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
    click('다시 열기')
    expect(load).toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')).toBeNull()
  })

  it('closes on Escape without closing the surrounding space and returns focus to the poster', async () => {
    await openPlayer()
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    act(() => { must(button('영상 보기'), 'play').dispatchEvent(event) })
    expect(event.defaultPrevented).toBe(true)
    expect(host.querySelector('video')).toBeNull()
    expect(document.activeElement).toBe(button(/봄 숲 친구들 영상 보기/))
  })
})
