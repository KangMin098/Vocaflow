// apps/web/src/components/kids/__tests__/expanded-activities.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KidsActivityView } from '../Activities'
import { ACTIVITY_REGISTRY } from '../activities/registry'
import { activityWords, courseAssets, expectedActivityResponse, isCourseReady, type KidsActivity, type KidsCourse, type KidsWord } from '../contracts'

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { id: 'activity', instruction: '소리 듣고 해 봐요.', instructionAudio: audio }
const targets = ['listen-find', 'listen-move', 'word-find'] as const
const sequences = ['listen-order', 'picture-match', 'word-bingo'] as const
const color: KidsActivity = { ...base, kind: 'listen-color', target: sun, palette: [{ id: 'yellow', ko: '노랑', color: '#ffcc44', audio }, { id: 'blue', ko: '파랑', color: '#3377cc', audio }], answer: 'yellow' }
const variants: KidsActivity[] = [
  ...targets.map(kind => ({ ...base, kind, target: sun, choices: [moon, sun] })),
  ...sequences.map(kind => ({ ...base, kind, sequence: [sun, moon], choices: [moon, sun] })),
  color,
  { ...base, kind: 'sound-compare', pair: [sun, moon] },
  { ...base, kind: 'picture-card', words: [sun, moon] },
  { ...base, kind: 'chant', words: [sun, moon] },
]
let root: Root, host: HTMLDivElement
const play = vi.fn(), complete = vi.fn()
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); play.mockReset(); complete.mockReset(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(() => { act(() => root.unmount()); host.remove() })
function render(activity: KidsActivity) { act(() => root.render(<KidsActivityView activity={activity} play={play} onComplete={complete} />)) }
function button(name: string) { const node = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(item => item.getAttribute('aria-label') === name); if (!node) throw new Error(`Missing button ${name}`); return node }
function click(name: string) { act(() => button(name).click()) }
async function next() { await act(async () => button('Next activity').click()) }
function solve(activity: KidsActivity) {
  switch (activity.kind) {
    case 'listen-find': case 'listen-move': case 'word-find': click('해'); break
    case 'listen-order': case 'picture-match': case 'word-bingo': click('해'); click('달'); break
    case 'listen-color': click('노랑 물감'); break
    case 'sound-compare': click('다른 소리'); break
    case 'picture-card': case 'chant': click('해 듣기'); click('달 듣기'); break
  }
}

describe('published activity registry and real interactions', () => {
  it('registers exactly nineteen complete kinds and six listening actions', () => {
    expect(Object.keys(ACTIVITY_REGISTRY)).toHaveLength(37)
    for (const kind of ['listen', 'listen-order', 'listen-color', 'listen-find', 'sound-compare', 'listen-move'] as const) expect(ACTIVITY_REGISTRY[kind].View).toBeTypeOf('function')
  })
  it.each(variants.map(activity => [activity.kind, activity] as const))('%s requires interaction and completes through the common envelope', async (_, activity) => {
    render(activity)
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
    expect(play).not.toHaveBeenCalled()
    solve(activity); await next()
    expect(complete).toHaveBeenCalledTimes(1)
    const attempt = complete.mock.calls[0][0]
    expect(attempt).toMatchObject({ activityId: activity.id, kind: activity.kind, assisted: false })
    if (ACTIVITY_REGISTRY[activity.kind].evidence === 'exposure') expect(attempt.firstCorrect).toBeNull()
    else expect(attempt.firstResponse).toEqual(expectedActivityResponse(activity))
  })
  it('freezes the first complete ordering response through mistakes and retry', async () => {
    const activity = variants.find(item => item.kind === 'listen-order')!
    render(activity); click('달'); click('해'); click('달'); click('해'); click('해'); click('달'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['moon', 'sun'], firstCorrect: false, assisted: true })
  })
  it('one wrong selection never becomes correct evidence after a correction', async () => {
    render(variants[0]); click('달'); click('해'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['moon'], firstCorrect: false, assisted: false })
  })
  it('does not submit half an ordering answer or skip a step on rapid repeated taps', () => {
    render(variants.find(item => item.kind === 'listen-order')!); click('해'); click('해')
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
    expect(complete).not.toHaveBeenCalled()
    expect(host.querySelectorAll('[data-filled=true]')).toHaveLength(1)
  })
  it('preserves the first payload when saving fails and blocks duplicate in-flight saves', async () => {
    let resolve!: () => void
    complete.mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(() => new Promise<void>(done => { resolve = done }))
    render(variants[0]); solve(variants[0]); await next()
    await act(async () => { button('Next activity').click(); button('Next activity').click() })
    expect(complete).toHaveBeenCalledTimes(2)
    expect(complete.mock.calls[1][0]).toEqual(complete.mock.calls[0][0])
    await act(async () => resolve())
  })
  it('a repeated kind with a new activity id starts without another activity response', () => {
    render(variants[0]); solve(variants[0]); render({ ...variants[0], id: 'second' })
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
    expect(button('해').disabled).toBe(false)
  })
  it('same-sound comparison supports true equality without a lexical answer label', async () => {
    render({ ...base, kind: 'sound-compare', pair: [sun, sun] }); click('같은 소리'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['same'], firstCorrect: true })
  })
  it('keeps each search picture unique and marks only the found object', async () => {
    render(variants.find(item => item.kind === 'listen-find')!)
    expect(host.querySelectorAll('.play-search-object')).toHaveLength(2)
    expect(host.querySelectorAll('[data-found=true]')).toHaveLength(0)
    click('해')
    expect(host.querySelectorAll('[data-found=true]')).toHaveLength(1)
    expect(button('해').getAttribute('aria-pressed')).toBe('true')
    expect(button('달').getAttribute('aria-pressed')).toBe('false')
    await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['sun'], firstCorrect: true })
  })
  it('search retries show help only after two misses and retain first evidence', async () => {
    render(variants.find(item => item.kind === 'listen-find')!)
    click('달'); expect(host.querySelector('.kids-hint')).toBeNull()
    click('달'); expect(button('해').classList.contains('kids-hint')).toBe(true)
    click('해'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['moon'], firstCorrect: false, assisted: true })
  })
  it('uses a neutral search ground when colors are answer choices', () => {
    const red: KidsWord = { word: 'red', ko: '빨강', kind: 'color', value: '#c8423a', audio }
    const blue: KidsWord = { word: 'blue', ko: '파랑', kind: 'color', value: '#3a6bc8', audio }
    render({ ...base, kind: 'listen-find', target: red, choices: [blue, red] })
    expect(host.querySelector('.play-search-world')?.getAttribute('data-color-task')).toBe('true')
    expect(host.querySelectorAll('.play-search-object')).toHaveLength(2)
  })
  it('paints the selected color without prematurely showing the answer or finishing a retry', async () => {
    render(color)
    const paper = () => host.querySelector('.play-paint-paper')!
    expect(paper().getAttribute('data-painted')).toBe('false')
    expect(host.querySelectorAll('.play-paint-pot[aria-pressed=true]')).toHaveLength(0)
    click('파랑 물감')
    expect(paper().getAttribute('data-paint-id')).toBe('blue')
    expect(host.querySelector('.play-paper-strokes g')?.getAttribute('stroke')).toBe('#3377cc')
    expect(host.querySelector('.play-paper-complete')).toBeNull()
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
    click('노랑 물감'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['blue'], firstCorrect: false, assisted: false })
  })
  it('a new paint activity clears the previous selection and paper', () => {
    render(color); click('파랑 물감'); render({ ...color, id: 'new-paper' })
    expect(host.querySelector('.play-paint-paper')?.getAttribute('data-painted')).toBe('false')
    expect(host.querySelectorAll('.play-paint-pot[aria-pressed=true]')).toHaveLength(0)
  })
  it('shows only the child-selected cargo, never the unheard answer order', () => {
    render(variants.find(item => item.kind === 'listen-order')!)
    const cargo = () => host.querySelector('.play-cargo-sequence')!
    expect(cargo().querySelectorAll('[data-filled=true]')).toHaveLength(0)
    click('달')
    expect(cargo().querySelectorAll('[data-filled=true]')).toHaveLength(1)
    expect(cargo().querySelector('[data-filled=true] .kids-word-art')).not.toBeNull()
    click('해') // Wrong order empties the cargo without replacing first evidence.
    expect(cargo().querySelectorAll('[data-filled=true]')).toHaveLength(0)
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
  })
  function pointer(name: string, type: string, x: number, y: number, id = 1) {
    const event = new PointerEvent(type, { bubbles: true, pointerId: id, isPrimary: true, button: 0, clientX: x, clientY: y })
    act(() => button(name).dispatchEvent(event))
  }
  function prepareMove() {
    render(variants.find(item => item.kind === 'listen-move')!)
    vi.spyOn(host.querySelector('.play-delivery-boat')!, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 200, right: 400, bottom: 350 } as DOMRect)
  }
  it('accepts a drop once and suppresses its following browser click', async () => {
    prepareMove()
    pointer('해', 'pointerdown', 20, 20); pointer('해', 'pointermove', 150, 250); pointer('해', 'pointerup', 150, 250)
    act(() => button('해').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })))
    expect(host.querySelector('[data-delivered=true]')).not.toBeNull()
    expect(host.querySelector('.play-delivery-floating')).toBeNull()
    await next()
    expect(complete).toHaveBeenCalledTimes(1)
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['sun'], firstCorrect: true, assisted: false })
  })
  it('ignores drops outside the boat, other pointers and canceled gestures', async () => {
    prepareMove()
    pointer('달', 'pointerdown', 20, 20); pointer('달', 'pointermove', 150, 250, 2); pointer('달', 'pointerup', 150, 250, 2)
    expect(host.querySelector('[aria-label="Next activity"]')).toBeNull()
    pointer('달', 'pointermove', 40, 80); pointer('달', 'pointerup', 40, 80)
    act(() => button('달').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })))
    pointer('달', 'pointerdown', 20, 20); pointer('달', 'pointermove', 150, 250); pointer('달', 'pointercancel', 150, 250)
    expect(host.querySelector('.play-delivery-floating')).toBeNull()
    click('해'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['sun'], firstCorrect: true })
  })
  it('keeps a wrong delivered choice as first evidence after successful keyboard correction', async () => {
    prepareMove()
    pointer('달', 'pointerdown', 20, 20); pointer('달', 'pointermove', 150, 250); pointer('달', 'pointerup', 150, 250)
    expect(host.querySelector('[data-delivered=true]')).toBeNull()
    click('해'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['moon'], firstCorrect: false, assisted: false })
  })
  it('cancels a carried picture when leaving the app without recording an answer', async () => {
    prepareMove()
    pointer('달', 'pointerdown', 20, 20); pointer('달', 'pointermove', 150, 250)
    act(() => window.dispatchEvent(new Event('pagehide')))
    pointer('달', 'pointerup', 150, 250)
    act(() => button('달').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })))
    expect(host.querySelector('.play-delivery-floating')).toBeNull()
    click('해'); await next()
    expect(complete.mock.calls[0][0]).toMatchObject({ firstResponse: ['sun'], firstCorrect: true })
  })
})

describe('variable course publication contract', () => {
  const safe = new Set(['sun', 'moon'])
  function course(count: number): KidsCourse { return { id: 'new', revision: '1', title: '소리', welcomeAudio: audio, completeAudio: audio, activities: Array.from({ length: count }, (_, index) => ({ ...variants[index % variants.length], id: `activity-${index}` })) } }
  it.each([5, 6, 7])('accepts %i activities with repeated kinds and distinct ids', count => {
    const value = course(count); value.activities = value.activities.map((_, index) => ({ ...variants[0], id: `activity-${index}` }))
    expect(isCourseReady(value, safe)).toBe(true)
  })
  it.each([0, 4, 8])('rejects %i activities', count => expect(isCourseReady(course(count), safe)).toBe(false))
  it('rejects duplicated activity identities', () => { const value = course(5); value.activities[1].id = value.activities[0].id; expect(isCourseReady(value, safe)).toBe(false) })
  it.each(variants.map(activity => [activity.kind, activity] as const))('%s validates all safe words and collects local media', (_, activity) => {
    const value = course(5); value.activities[0] = { ...activity, id: 'expanded' }
    expect(isCourseReady(value, safe)).toBe(true)
    expect(isCourseReady(value, new Set(['sun']))).toBe(false)
    expect(activityWords(activity).length).toBeGreaterThan(0)
    expect(courseAssets(value)).toContain(audio)
  })
  it('rejects missing sequence choices and unsafe palette media', () => {
    const value = course(5); value.activities[0] = { ...base, kind: 'listen-order', sequence: [sun, moon], choices: [sun] }
    expect(isCourseReady(value, safe)).toBe(false)
    value.activities[0] = { ...color, palette: color.palette.map(paint => ({ ...paint, audio: 'https://unreviewed.invalid/audio.mp3' })) }
    expect(isCourseReady(value, safe)).toBe(false)
  })
  it.each(['picture-card', 'chant'] as const)('rejects duplicate %s words that could never fill the visited cursor', kind => {
    const value = course(5); value.activities[0] = { ...base, kind, words: [sun, sun] }
    expect(isCourseReady(value, safe)).toBe(false)
  })
})
