// apps/web/src/components/kids/__tests__/kids-journey.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsComplete, KidsCoursePlayer, KidsHome } from '../KidsApp'
import { journeyState, KidsHoldExit, KidsJourney } from '../KidsJourney'
import type { KidsCourse, KidsWord } from '../contracts'

const mocks = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), track: vi.fn() }))
vi.mock('../useKidsAudio', () => ({ useKidsAudio: () => ({ ...mocks, failed: false, playing: false }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))
vi.mock('next/link', () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }))

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { instruction: '소리를 들어요', instructionAudio: audio }
const course: KidsCourse = {
  id: 'test-only', revision: '1', title: 'Test only', welcomeAudio: audio, completeAudio: audio,
  activities: [
    { ...base, id: 'listen', kind: 'listen', target: sun, choices: [sun, moon] },
    { ...base, id: 'trace', kind: 'trace', letter: 'S', letterAudio: audio },
    { ...base, id: 'initial', kind: 'initial', target: sun, answer: 'S', choices: [{ letter: 'M', audio }, { letter: 'S', audio }] },
    { ...base, id: 'repeat', kind: 'repeat', target: sun },
    { ...base, id: 'book', kind: 'book', pages: [{ image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }] },
  ],
}
const profiles = [{ id: 'leaf-child', name: '나무', avatar: 'leaf' as const }, { id: 'shell-child', name: '바다', avatar: 'shell' as const }]
const availability = { course, reason: 'ready' as const }
const words = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
let root: Root | null = null
let host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

async function render(node: React.ReactNode) {
  if (!root) { host = document.createElement('div'); document.body.append(host); root = createRoot(host) }
  await act(async () => root?.render(node))
}
function control(label: string) {
  const item = [...host.querySelectorAll<HTMLElement>('button,a')].find(element => element.getAttribute('aria-label') === label)
  if (!item) throw new Error(`Missing control: ${label}`)
  return item
}
async function click(label: string) { await act(async () => control(label).click()) }
function gateSequence() {
  const instruction = host.querySelector('[data-testid="kids-gate-instruction"]')?.textContent ?? ''
  return instruction.replace(' 순서로 눌러 주세요.', '').split(', ').map(word => words.indexOf(word))
}
async function enterSequence(sequence: number[]) { for (const number of sequence) await click(`숫자 ${number}`) }
async function openAdult() { await click('보호자 안내'); await enterSequence(gateSequence()) }
async function fillProfile(consent = true) {
  await act(async () => {
    const input = host.querySelector<HTMLInputElement>('.kids-adult-dialog input[autocomplete="off"]')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, ' 새싹 ')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  if (consent) await act(async () => host.querySelector<HTMLInputElement>('.kids-consent input')!.click())
}
function submitProfile() { host.querySelector('.kids-adult-dialog form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) }
function profileButton(name: string) { return [...host.querySelectorAll<HTMLButtonElement>('.kids-profile-list button')].find(button => button.textContent === name)! }

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) { this.setAttribute('open', '') })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) { this.removeAttribute('open') })
})
afterEach(async () => { if (root) await act(async () => root?.unmount()); root = null; host?.remove(); vi.restoreAllMocks(); vi.useRealTimers() })

describe('Kids island journey', () => {
  it.each([6, 7])('renders %i different activity positions without overlapping the last two nodes', async count => {
    const expanded = { ...course, activities: Array.from({ length: count }, (_, index) => ({ ...course.activities[index % course.activities.length], id: `step-${index}` })) }
    await render(<KidsJourney course={expanded} cursor={count - 1} known play={vi.fn()} />)
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('.kids-journey-stop'))
    expect(nodes).toHaveLength(count)
    expect(new Set(nodes.map(node => node.style.getPropertyValue('--node-x'))).size).toBe(count)
    expect(host.querySelector('ol')?.getAttribute('aria-label')).toBe(`Today's course: ${count} activities`)
  })
  it('sends one profile creation for batched submits and freezes its fields until acknowledgement', async () => {
    let finish!: () => void
    const create = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
    const select = vi.fn()
    await render(<KidsHome availability={availability} profiles={profiles} onCreateProfile={create} onSelectProfile={select} />)
    await openAdult(); await fillProfile()
    act(() => { submitProfile(); submitProfile(); profileButton('바다').click() })
    expect(create).toHaveBeenCalledOnce()
    expect(select).not.toHaveBeenCalled()
    expect(create).toHaveBeenCalledWith({ name: '새싹', avatar: 'seed', guardianConsent: true })
    expect(host.querySelector<HTMLInputElement>('.kids-adult-dialog input[autocomplete="off"]')!.disabled).toBe(true)
    expect(host.querySelector<HTMLInputElement>('.kids-consent input')!.disabled).toBe(true)
    expect((control('조개') as HTMLButtonElement).disabled).toBe(true)
    await act(async () => finish())
    expect(host.querySelector('.kids-adult-dialog')).toBeNull()
  })

  it('does not send a creation without consent even if a form event bypasses browser validation', async () => {
    const create = vi.fn()
    await render(<KidsHome availability={availability} onCreateProfile={create} />)
    await openAdult(); await fillProfile(false)
    act(() => submitProfile())
    expect(create).not.toHaveBeenCalled()
    expect(host.querySelector('.kids-adult-dialog')).not.toBeNull()
  })

  it('serializes competing profile selection and creation before React renders', async () => {
    let finish!: () => void
    const select = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
    const create = vi.fn()
    await render(<KidsHome availability={availability} profiles={profiles} onSelectProfile={select} onCreateProfile={create} />)
    await openAdult(); await fillProfile()
    act(() => { profileButton('나무').click(); profileButton('바다').click(); submitProfile() })
    expect(select).toHaveBeenCalledOnce()
    expect(select).toHaveBeenCalledWith(profiles[0])
    expect(create).not.toHaveBeenCalled()
    await act(async () => finish())
  })

  it('allows one retry after creation fails and keeps the entered profile', async () => {
    const create = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    await render(<KidsHome availability={availability} onCreateProfile={create} />)
    await openAdult(); await fillProfile()
    await act(async () => submitProfile())
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('저장하지 못했어요')
    expect(host.querySelector<HTMLInputElement>('.kids-adult-dialog input[autocomplete="off"]')!.disabled).toBe(false)
    await act(async () => submitProfile())
    expect(create).toHaveBeenCalledTimes(2)
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0])
    expect(host.querySelector('.kids-adult-dialog')).toBeNull()
  })

  it.each(['resolve', 'reject'] as const)('ignores an old dialog creation response after close and reopen: %s', async outcome => {
    let finish!: () => void
    let reject!: (reason: Error) => void
    const create = vi.fn(() => new Promise<void>((resolve, fail) => { finish = resolve; reject = fail }))
    await render(<KidsHome availability={availability} onCreateProfile={create} />)
    await openAdult(); await fillProfile(); await act(async () => submitProfile())
    await click('보호자 안내 닫기'); await openAdult()
    await act(async () => outcome === 'resolve' ? finish() : reject(new Error('old response')))
    expect(host.querySelector('.kids-adult-dialog')).not.toBeNull()
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(host.querySelector<HTMLInputElement>('.kids-adult-dialog input[autocomplete="off"]')!.value).toBe('')
  })

  it.each(['resolve', 'reject'] as const)('ignores an old dialog selection response after close and reopen: %s', async outcome => {
    let finish!: () => void
    let reject!: (reason: Error) => void
    const select = vi.fn(() => new Promise<void>((resolve, fail) => { finish = resolve; reject = fail }))
    await render(<React.StrictMode><KidsHome availability={availability} profiles={profiles} onSelectProfile={select} /></React.StrictMode>)
    await openAdult(); await act(async () => profileButton('바다').click())
    await click('보호자 안내 닫기'); await openAdult()
    await act(async () => outcome === 'resolve' ? finish() : reject(new Error('old response')))
    expect(host.querySelector('.kids-adult-dialog')).not.toBeNull()
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(profileButton('나무').disabled).toBe(false)
  })

  it('keeps selection available after a rejected profile request', async () => {
    const select = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    await render(<KidsHome availability={availability} profiles={profiles} onSelectProfile={select} />)
    await openAdult(); await act(async () => profileButton('바다').click())
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('선택하지 못했어요')
    await act(async () => profileButton('바다').click())
    expect(select.mock.calls).toEqual([[profiles[1]], [profiles[1]]])
    expect(host.querySelector('.kids-adult-dialog')).toBeNull()
  })

  it('shows playback only for the exact instruction source and clears it on end or other audio', async () => {
    const distinct = { ...course, activities: course.activities.map(activity => ({ ...activity, instructionAudio: `/instruction-${activity.id}.wav` })) }
    await render(<KidsJourney course={distinct} cursor={1} known play={mocks.play} playingAudio="/instruction-repeat.wav" />)
    const nodes = () => [...host.querySelectorAll<HTMLButtonElement>('.kids-journey-node')]
    expect(nodes().map(node => node.dataset.speaking)).toEqual(['false', 'false', 'false', 'true', 'false'])
    expect(nodes()[1].getAttribute('aria-current')).toBe('step')
    await render(<KidsJourney course={distinct} cursor={1} known play={mocks.play} playingAudio="/instruction-listen.wav" />)
    expect(nodes().map(node => node.dataset.speaking)).toEqual(['true', 'false', 'false', 'false', 'false'])
    for (const playingAudio of [null, '/welcome.wav', undefined]) {
      await render(<KidsJourney course={distinct} cursor={1} known play={mocks.play} playingAudio={playingAudio} />)
      expect(host.querySelector('[data-speaking="true"]')).toBeNull()
    }
  })
  it('plays an upcoming instruction without claiming playback, moving the cursor or awarding completion', async () => {
    const distinct = { ...course, activities: course.activities.map(activity => ({ ...activity, instructionAudio: `/instruction-${activity.id}.wav` })) }
    await render(<KidsJourney course={distinct} cursor={2} known play={mocks.play} />)
    await click('Read, hear how to play')
    expect(mocks.play).toHaveBeenCalledWith('/instruction-book.wav')
    expect(host.querySelector('[data-speaking="true"]')).toBeNull()
    expect([...host.querySelectorAll('.kids-journey-stop')].map(stop => stop.getAttribute('data-state'))).toEqual(['done', 'done', 'current', 'upcoming', 'upcoming'])
    expect(host.querySelector('[aria-current="step"]')?.getAttribute('aria-label')).toBe('First sound, up next, hear how to play')
    expect(host.querySelectorAll('.kids-journey-leaf')).toHaveLength(1)
    expect(host.querySelector('.kids-journey-leaf')?.getAttribute('aria-hidden')).toBe('true')
  })
  it('keeps unknown and finished journeys free of a fabricated current marker', async () => {
    for (const state of [{ cursor: 0, known: false }, { cursor: 5, known: true }]) {
      await render(<KidsJourney course={course} {...state} play={mocks.play} />)
      expect(host.querySelector('[aria-current]')).toBeNull()
      expect(host.querySelector('.kids-journey-leaf')).toBeNull()
      expect(host.querySelectorAll('button:not([disabled])')).toHaveLength(5)
    }
    expect(host.querySelectorAll('.kids-journey-check')).toHaveLength(5)
  })
  it('does not play a late authorization error after leaving the course', async () => {
    let reject!: (error: Error) => void
    const begin = vi.fn(() => new Promise<void>((_resolve, rejectPromise) => { reject = rejectPromise }))
    await render(<KidsCoursePlayer course={course} initialProgress={0} onCourseBegin={begin} />)
    await click('안내 듣고 활동 시작')
    await act(async () => { root!.unmount(); root = null })
    await act(async () => reject(new Error('late rejection')))
    expect(mocks.play).not.toHaveBeenCalledWith('/kids/media/curriculum/room-error.wav')
  })
  it('does not let an old course save replace a newly selected course', async () => {
    let finish!: () => void
    const save = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={save} />)
    await click('안내 듣고 활동 시작'); await click('해'); await click('다음 활동')
    await render(<KidsCoursePlayer course={{ ...course, id: 'new-course' }} initialProgress={2} onProgress={vi.fn()} />)
    await act(async () => finish())
    expect(host.querySelector('.kids-progress')?.getAttribute('aria-label')).toBe('Activity 3 of 5')
    expect(host.querySelector('[data-testid="kids-activity-invitation"]')?.getAttribute('data-kind')).toBe('initial')
    expect(host.querySelector('.kids-audio-error')).toBeNull()
  })
  it('keeps the same activity after a failed save and offers the spoken round-arrow retry', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    await render(<KidsCoursePlayer course={course} initialProgress={0} onProgress={save} />)
    await click('안내 듣고 활동 시작')
    await click('해')
    await click('다음 활동')
    expect(host.querySelector('.kids-progress')?.getAttribute('aria-label')).toBe('Activity 1 of 5')
    // 한국어 room-error 녹음을 자동으로 틀지 않는다 — 영어 한마디 try-again 녹음이 없으면 조용히, 동그란 화살표 그림으로 알린다
    expect(mocks.play).not.toHaveBeenCalledWith('/kids/media/curriculum/room-error.wav')
    expect(control('이어할 위치 다시 저장')).not.toBeNull()
    expect(host.querySelector('.kids-reward-stars')).toBeNull()
    await click('이어할 위치 다시 저장')
    const submitted = { independent: true, activityId: 'listen', kind: 'listen', firstCorrect: true, assisted: false, firstResponse: ['sun'] }
    expect(save.mock.calls).toEqual([[1, submitted], [1, submitted]])
    expect(host.querySelector('.kids-progress')?.getAttribute('aria-label')).toBe('Activity 2 of 5')
    expect(host.querySelector('[data-testid="kids-activity-invitation"]')?.getAttribute('data-kind')).toBe('trace')
  })
  it('can retry course authorization through the same round-arrow control', async () => {
    const begin = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    await render(<KidsCoursePlayer course={course} initialProgress={0} onCourseBegin={begin} />)
    await click('안내 듣고 활동 시작')
    expect(host.querySelector('.kids-choices')).toBeNull()
    await click('이어할 위치 다시 저장')
    expect(begin).toHaveBeenCalledTimes(2)
    expect(host.querySelector('.kids-choices')).not.toBeNull()
  })
  it('keeps the active activity when a server response recreates the same course props', async () => {
    const begin = vi.fn().mockResolvedValue(undefined), save = vi.fn().mockResolvedValue(undefined)
    await render(<KidsCoursePlayer course={course} initialProgress={1} onCourseBegin={begin} onProgress={save} />)
    await click('안내 듣고 활동 시작')
    expect(host.querySelector('[role="application"]')).not.toBeNull()
    await render(<KidsCoursePlayer course={{ ...course }} initialProgress={1} onCourseBegin={begin} onProgress={save} />)
    expect(host.querySelector('[role="application"]')).not.toBeNull()
    expect(host.querySelector('.kids-start')).toBeNull()
    expect(begin).toHaveBeenCalledTimes(1)
  })
  it('derives a fixed course-completion reward only from a valid completed cursor', () => {
    expect(journeyState(course, 4)).toMatchObject({ complete: false, stars: 0 })
    expect(journeyState(course, 5)).toMatchObject({ complete: true, stars: 3 })
    for (const index of [undefined, -1, 6, 4.5, NaN]) expect(journeyState(course, index)).toMatchObject({ known: false, complete: false, stars: 0 })
    expect(journeyState(null, 5).stars).toBe(0)
  })

  it('shows actual activity positions and the selected saved face, updating without stale progress', async () => {
    await render(<KidsHome availability={availability} profiles={profiles} selectedProfileId="leaf-child" initialProgress={2} />)
    expect(host.querySelectorAll('.kids-journey-stop')).toHaveLength(5)
    expect(host.querySelectorAll('.kids-journey-stop[data-state="done"]')).toHaveLength(2)
    expect(host.querySelectorAll('[aria-current="step"]')).toHaveLength(1)
    expect(host.querySelector('.kids-profile .kids-avatar')?.getAttribute('data-avatar')).toBe('leaf')
    expect(control('오늘 코스 이어하기').getAttribute('href')).toBe('/everyen/play/course')
    await render(<KidsHome availability={availability} profiles={profiles} selectedProfileId="shell-child" initialProgress={0} />)
    expect(host.querySelectorAll('.kids-journey-stop[data-state="done"]')).toHaveLength(0)
    expect(host.querySelector('.kids-profile .kids-avatar')?.getAttribute('data-avatar')).toBe('shell')
    expect(control('오늘 코스 시작')).toBeTruthy()
  })

  it('does not promote another tab-local session into an account reward or start permission', async () => {
    sessionStorage.setItem('vocaflow-kids-session-v1', JSON.stringify({ courseId: course.id, revision: course.revision, index: 5, attempts: Array(5).fill({}) }))
    await render(<KidsHome availability={availability} />)
    expect(host.querySelector('.kids-reward-stars')?.getAttribute('data-earned')).toBe('0')
    expect(host.querySelector('a[href="/everyen/play/course"]')).toBeNull()
    expect((control('그림책 다시 읽기') as HTMLButtonElement).disabled).toBe(false)
  })

  it('requires the local word-number gate before revealing guardian controls', async () => {
    const select = vi.fn()
    await render(<KidsHome availability={availability} profiles={profiles} selectedProfileId="leaf-child" initialProgress={0} onSelectProfile={select} />)
    await click('보호자 안내')
    expect(host.querySelector('h2')?.textContent).toBe('보호자 확인')
    expect(host.querySelector('a[href^="/login"]')).toBeNull()
    expect(host.querySelector('.kids-profile-list')).toBeNull()
    const sequence = gateSequence()
    expect(sequence).toHaveLength(3)
    expect(sequence.every(number => number >= 0 && number <= 9)).toBe(true)
    await enterSequence([(sequence[0] + 1) % 10, sequence[1], sequence[2]])
    expect(host.querySelector('h2')?.textContent).toBe('보호자 확인')
    expect(select).not.toHaveBeenCalled()
    await enterSequence(sequence)
    expect(host.querySelector('h2')?.textContent).toBe('보호자 안내')
    const child = [...host.querySelectorAll<HTMLButtonElement>('.kids-profile-list button')].find(button => button.textContent === '바다')!
    await act(async () => child.click())
    expect(select).toHaveBeenCalledWith(profiles[1])
  })

  it('replays a completed book without changing progress, storing inventory or adding stars', async () => {
    const storage = vi.spyOn(Storage.prototype, 'setItem')
    await render(<KidsHome availability={availability} initialProgress={5} />)
    await click('그림책 다시 읽기')
    expect(host.querySelector('dialog[aria-label="Read the book again"]')).not.toBeNull()
    await click('sun 듣기')
    expect(mocks.play).toHaveBeenCalledWith(audio)
    await click('다음 활동')
    expect(host.querySelector('dialog[aria-label="Read the book again"]')).toBeNull()
    expect(host.querySelector('.kids-reward-stars')?.getAttribute('data-earned')).toBe('3')
    expect(storage).not.toHaveBeenCalled()
    expect(mocks.track).not.toHaveBeenCalledWith(expect.objectContaining({ props: expect.objectContaining({ action: 'advance' }) }))
  })

  it('shows a room preview with the same completion stars and no spending controls', async () => {
    await render(<KidsHome availability={availability} initialProgress={3} />)
    await click('핍의 방 미리보기')
    expect(host.querySelector('.kids-room-dialog .kids-reward-stars')?.getAttribute('data-earned')).toBe('0')
    expect(host.querySelectorAll('.kids-room-dialog button')).toHaveLength(1)
    await click('Close the room')
    await render(<KidsHome availability={availability} initialProgress={5} />)
    await click('핍의 방 미리보기')
    expect(host.querySelector('.kids-room-dialog .kids-reward-stars')?.getAttribute('data-earned')).toBe('3')
  })

  it('allows safe book replay before course completion without advancing the current activity', async () => {
    const storage = vi.spyOn(Storage.prototype, 'setItem')
    await render(<KidsHome availability={availability} initialProgress={2} />)
    await click('그림책 다시 읽기')
    await click('다음 활동')
    expect(host.querySelector('dialog[aria-label="Read the book again"]')).toBeNull()
    expect(host.querySelectorAll('.kids-journey-stop[data-state="done"]')).toHaveLength(2)
    expect(host.querySelector('.kids-reward-stars')?.getAttribute('data-earned')).toBe('0')
    expect(storage).not.toHaveBeenCalled()
  })

  it('requires an 800ms pointer hold and cancels short or abandoned presses', async () => {
    vi.useFakeTimers()
    const open = vi.fn()
    await render(<KidsHoldExit onOpen={open} />)
    const button = control('Leave the course')
    const pointer = (type: string) => act(() => { button.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 })) })
    pointer('pointerdown'); act(() => vi.advanceTimersByTime(400)); pointer('pointerup')
    act(() => vi.advanceTimersByTime(800)); expect(open).not.toHaveBeenCalled()
    pointer('pointerdown'); act(() => vi.advanceTimersByTime(799)); expect(open).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1)); expect(open).toHaveBeenCalledOnce()
  })

  it('supports Space hold, Enter confirmation and assistive click without a pointer', async () => {
    vi.useFakeTimers()
    const open = vi.fn()
    await render(<KidsHoldExit onOpen={open} />)
    const button = control('Leave the course')
    act(() => { button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })) })
    act(() => vi.advanceTimersByTime(800))
    expect(open).toHaveBeenCalledTimes(1)
    act(() => { button.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })) })
    act(() => { button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    expect(open).toHaveBeenCalledTimes(2)
    await click('Leave the course')
    expect(open).toHaveBeenCalledTimes(3)
  })

  it('keeps a captured hold through boundary and focus events after an Enter confirmation', async () => {
    vi.useFakeTimers()
    const open = vi.fn()
    await render(<KidsHoldExit onOpen={open} />)
    const button = control('Leave the course')
    Object.assign(button, { setPointerCapture: vi.fn(), hasPointerCapture: () => true })
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ left: 10, right: 110, top: 10, bottom: 110 } as DOMRect)
    act(() => { button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    open.mockClear()
    act(() => {
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 7, clientX: 50, clientY: 50 }))
      button.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerId: 7, clientX: 50, clientY: 50 }))
      button.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
      button.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 7, clientX: 60, clientY: 60 }))
      vi.advanceTimersByTime(850)
      button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }))
    })
    expect(open).toHaveBeenCalledOnce()
  })

  it.each(['outside', 'pointercancel', 'lostpointercapture', 'window-blur'])('cancels a captured pointer hold on %s', async reason => {
    vi.useFakeTimers()
    const open = vi.fn()
    await render(<KidsHoldExit onOpen={open} />)
    const button = control('Leave the course')
    Object.assign(button, { setPointerCapture: vi.fn(), hasPointerCapture: () => true })
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ left: 10, right: 110, top: 10, bottom: 110 } as DOMRect)
    act(() => {
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 7, clientX: 50, clientY: 50 }))
      vi.advanceTimersByTime(400)
      if (reason === 'window-blur') window.dispatchEvent(new Event('blur'))
      else button.dispatchEvent(new PointerEvent(reason === 'outside' ? 'pointermove' : reason, { bubbles: true, pointerId: 7, clientX: 111, clientY: 50 }))
      vi.advanceTimersByTime(850)
    })
    expect(open).not.toHaveBeenCalled()
  })

  it('renders three completion stars independently of correctness and keeps copy screen-reader only', async () => {
    await render(<KidsComplete course={course} />)
    expect(host.querySelectorAll('.kids-reward-stars svg[data-earned="true"]')).toHaveLength(3)
    expect(host.querySelector('h1')?.className).toBe('kids-sr')
    expect(host.querySelector('p')?.textContent).toContain('맞힌 개수와 관계없이')
    // §4.1: 코스 끝은 스스로 한 수가 아니라 오늘 만난 낱말을 크게 보여 준다.
    expect(host.querySelector('.play-complete-met')?.getAttribute('aria-label')).toMatch(/^오늘 만난 낱말 [0-9]+개$/)
    expect(control('섬으로 돌아가기').getAttribute('href')).toBe('/everyen/play')
  })

  it('separates first-met words from words met again when earlier words are known', async () => {
    const met = () => host.querySelector('.play-complete-met')!
    await render(<KidsComplete course={course} metBefore={['not-in-this-course']} />)
    const count = met().querySelectorAll('li').length
    expect(count).toBeGreaterThan(0)
    expect(met().getAttribute('aria-label')).toMatch(new RegExp(`, 처음 만난 낱말 ${count}개$`))
    expect(met().querySelectorAll('li[data-new]')).toHaveLength(count)
    const words = [...met().querySelectorAll('li')].map(item => item.textContent!.toLowerCase())
    await render(<KidsComplete course={course} metBefore={words} />)
    expect(met().getAttribute('aria-label')).toMatch(/, 처음 만난 낱말 0개$/)
    expect(met().querySelector('li[data-new]')).toBeNull()
    expect(met().querySelector('.play-complete-met-line')?.textContent).not.toContain('처음') // 0개면 줄에 쓰지 않는다
  })
})
