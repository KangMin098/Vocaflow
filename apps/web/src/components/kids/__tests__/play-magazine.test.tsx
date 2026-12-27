// apps/web/src/components/kids/__tests__/play-magazine.test.tsx
// @vitest-environment happy-dom
import { flatArt } from '@/lib/play-content/flat-art'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayMagazine } from '../PlayMagazine'
import { projectPlayMagazine } from '@/app/kids/_data/magazine'
import { KIDS_COURSES } from '@/app/kids/_data/catalog'
import { CONTENT_WORDS } from '@/app/kids/_data/content-words'
import { PLAY_PICNIC_STORY, PLAY_SNACK_STORY } from '@/lib/play-content/stories'
const mocks = vi.hoisted(() => ({ activity: vi.fn(), book: vi.fn(), story: vi.fn() }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../Activities', () => ({ KidsActivityView: (props: { onComplete: () => void }) => { mocks.activity(props); return <button aria-label="챈트 마침" onClick={props.onComplete} /> } }))
vi.mock('../KidsJourney', () => ({ KidsBookReplay: (props: { onClose: () => void }) => { mocks.book(props); return <button aria-label="Close the book" onClick={props.onClose} /> } }))
vi.mock('../PlayStoryTheater', () => ({ PlayStoryTheater: (props: { onExit: () => void }) => { mocks.story(props); return <button aria-label="이야기 마침" onClick={props.onExit} /> } }))
const begin = vi.fn(), page = vi.fn(), play = vi.fn(), stop = vi.fn(), close = vi.fn(), guardian = vi.fn()
const books = KIDS_COURSES.flatMap(course => course.activities.flatMap(activity => activity.kind === 'book' ? [{ courseId: course.id, revision: course.revision, activity, onBegin: begin, onPage: page }] : []))
const words = [...Object.values(CONTENT_WORDS), ...PLAY_PICNIC_STORY.scenes.flatMap(scene => [...scene.words])]
const projected = projectPlayMagazine(books, words, undefined, new Date('2026-12-08T03:00:00Z'))
if (!projected.available) throw new Error('Invalid magazine fixture')
const issue = projected
let host: HTMLDivElement, root: Root
beforeEach(() => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  HTMLDialogElement.prototype.showModal = function () { this.open = true }; HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks() })
function render(canStart = true, value = issue) { act(() => root.render(<PlayMagazine issue={value} books={books} play={play} stop={stop} onClose={close} onGuardian={guardian} canStart={canStart} />)) }
function click(name: string) { act(() => { const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.getAttribute('aria-label') === name); if (!button) throw new Error(name); button.click() }) }
describe('magazine picture spread', () => {
  it('uses the selected story for both its cover and theater and restores keyboard focus', () => {
    render(true, { ...issue, storyId: PLAY_SNACK_STORY.id })
    expect(host.querySelector('img')?.getAttribute('src')).toBe(flatArt(PLAY_SNACK_STORY.image))
    click('이번 주 핍의 간식 나눔 이야기')
    expect(mocks.story.mock.lastCall?.[0].story).toBe(PLAY_SNACK_STORY)
    click('이야기 마침')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('이번 주 핍의 간식 나눔 이야기')
  })
  it('fails closed for a missing story reference', () => {
    render(true, { ...issue, storyId: 'unknown' })
    expect(host.querySelector('.play-magazine-story')).toBeNull()
    expect(mocks.story).not.toHaveBeenCalled()
  })
  it('blocks same-batch home, back, guide and Escape during microphone capture', () => {
    render(); click('이번 주 핍의 소풍 이야기')
    const props = mocks.story.mock.lastCall?.[0], before = play.mock.calls.length
    act(() => {
      props.onCaptureChange(true)
      for (const label of ['홈으로', '매거진으로 돌아가기', '매거진 안내 다시 듣기']) host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click()
      props.onExit()
      const cancel = new Event('cancel', { bubbles: true, cancelable: true })
      host.querySelector('dialog')!.dispatchEvent(cancel); expect(cancel.defaultPrevented).toBe(true)
    })
    expect(close).not.toHaveBeenCalled(); expect(play).toHaveBeenCalledTimes(before)
    expect(host.querySelector('[aria-label="이야기 마침"]')).not.toBeNull()
    expect(host.querySelectorAll('.play-magazine-header button:disabled')).toHaveLength(3)
    act(() => props.onCaptureChange(false)); click('매거진으로 돌아가기')
    expect(host.querySelector('.play-magazine-spread')).not.toBeNull()
    click('홈으로'); expect(close).toHaveBeenCalledOnce()
  })
  it('opens a dialog with four real content choices and a guardian gate handoff', () => {
    render(); expect(host.querySelector('dialog')?.open).toBe(true)
    expect(host.querySelectorAll('.play-magazine-picks>button')).toHaveLength(5)
    click('매거진 안내 다시 듣기'); expect(play).toHaveBeenLastCalledWith(issue.guideAudio)
    expect(host.querySelector('.play-magazine-spread')?.textContent).not.toContain(issue.title)
    expect(begin).not.toHaveBeenCalled(); expect(page).not.toHaveBeenCalled()
  })
  it('returns from a story to the same issue and replays its matching guide', () => {
    render(); click('이번 주 핍의 소풍 이야기'); expect(host.querySelector('.play-magazine-spread')).toBeNull()
    click('이야기 마침'); expect(host.querySelector('.play-magazine-spread')).not.toBeNull(); click('매거진 안내 다시 듣기'); expect(play).toHaveBeenLastCalledWith(issue.guideAudio)
  })
  it('runs chant as exposure without any persistent completion binding', () => {
    render(); click('이번 주 낱말 챈트')
    expect(mocks.activity.mock.lastCall?.[0].activity.words).toEqual(issue.words)
    expect(mocks.activity.mock.lastCall?.[0]).not.toHaveProperty('onBookBegin')
    click('챈트 마침'); expect(host.querySelector('.play-magazine-spread')).not.toBeNull()
    expect(begin).not.toHaveBeenCalled(); expect(page).not.toHaveBeenCalled()
  })
  it('keeps existing book record callbacks instead of creating course attempts', async () => {
    render(); click('이번 주 1번째 그림책 읽기')
    const props = mocks.book.mock.lastCall?.[0]; expect(props.onBookBegin).toBe(begin)
    await props.onBookPage('read-id', 1); expect(page).toHaveBeenCalledWith('read-id', 1)
    expect(props).not.toHaveProperty('onComplete'); click('Close the book')
    expect(host.querySelectorAll('.play-magazine-book')).toHaveLength(2)
  })
  it('hands printing to the existing guardian flow and cleans audio on close', () => {
    render(); click('보호자와 인쇄 놀이 확인'); expect(guardian).toHaveBeenCalledOnce(); expect(stop).toHaveBeenCalled()
    click('홈으로'); expect(close).toHaveBeenCalledOnce()
    act(() => root.render(null)); expect(stop.mock.calls.length).toBeGreaterThanOrEqual(3)
  })
  it('preserves named picture controls if the original artwork fails', () => {
    render(); act(() => host.querySelector('.play-magazine-story img')!.dispatchEvent(new Event('error')))
    expect(host.querySelector('.play-magazine-story img')).toBeNull(); click('이번 주 핍의 소풍 이야기')
    expect(host.querySelector('[aria-label="이야기 마침"]')).not.toBeNull()
  })
  it('lets an open story finish after the time limit while blocking a new free activity', () => {
    render(); click('이번 주 핍의 소풍 이야기'); render(false)
    expect(host.querySelector('[aria-label="이야기 마침"]')).not.toBeNull(); click('이야기 마침')
    expect(host.querySelectorAll('.play-magazine-picks>button:disabled')).toHaveLength(4)
    click('이번 주 낱말 챈트'); expect(mocks.activity).not.toHaveBeenCalled()
    click('보호자와 인쇄 놀이 확인'); expect(guardian).toHaveBeenCalledOnce()
  })
})
