// apps/web/src/components/kids/activities/__tests__/motto-activity.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsActivity, MottoActivity } from '../../contracts'
import { KidsActivityView } from '../../Activities'
import { isMottoActivity } from '../MottoActivity'
import { configureSpeech } from '@/lib/play-device/speech'
import { MOTTO_PILOT_COURSE } from '@/lib/play-content/motto-pilot'

vi.mock('@/lib/play-content/sfx', () => ({ sfx: vi.fn() }))
vi.mock('@/lib/play-device/haptics', () => ({ haptic: vi.fn() }))

const of = <K extends MottoActivity['kind']>(kind: K) => MOTTO_PILOT_COURSE.activities.find(item => item.kind === kind) as Extract<KidsActivity, { kind: K }>

describe('motto activity views', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
  afterEach(() => { act(() => root.unmount()); host.remove(); configureSpeech(null) })
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(item => item.getAttribute('aria-label') === label && !item.disabled)
  const click = (label: string) => act(() => button(label)!.click())
  const render = (activity: KidsActivity, play = vi.fn(), onComplete = vi.fn()) => { act(() => root.render(<KidsActivityView activity={activity} play={play} onComplete={onComplete} />)); return { play, onComplete } }
  const remount = () => { act(() => root.unmount()); root = createRoot(host) }
  const finish = async (label = 'Next activity') => { await act(async () => button(label)!.click()) }

  it('detects every motto kind', () => {
    expect(MOTTO_PILOT_COURSE.activities.filter(isMottoActivity).map(item => item.kind)).toEqual(['listen-story', 'read-alone', 'say-picture', 'say-frame', 'write-picture', 'write-frame'])
  })

  it('listen-story: one listen keeps it independent, the first picture is the response', async () => {
    const activity = of('listen-story')
    const { play, onComplete } = render(activity)
    expect(host.querySelectorAll('img')).toHaveLength(0)
    click('Hear the story'); expect(play).toHaveBeenCalledWith(activity.audio)
    click('To the question')
    click(`Picture 1: ${activity.choices[0].imageAlt}`)
    await finish()
    expect(onComplete).toHaveBeenCalledWith({ activityId: activity.id, kind: 'listen-story', firstCorrect: true, assisted: false, firstResponse: [activity.answer], independent: true })
  })

  it('listen-story: replaying the story marks the attempt not independent', async () => {
    const activity = of('listen-story')
    const { onComplete } = render(activity)
    click('Hear the story'); click('Hear the story again'); click('To the question')
    click(`Picture 2: ${activity.choices[1].imageAlt}`)
    click(`Picture 1: ${activity.choices[0].imageAlt}`)
    await finish()
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ firstCorrect: false, firstResponse: [activity.choices[1].image], independent: false }))
  })

  it('read-alone: no narration by default; read-aloud marks not independent', async () => {
    const activity = of('read-alone')
    const { play, onComplete } = render(activity)
    expect(host.querySelector('.kids-read-text')?.textContent).toBe(activity.pages[0].text)
    click('Next page')
    expect(play).not.toHaveBeenCalled()
    click('To the question')
    click(`Picture 1: ${activity.choices[0].imageAlt}`)
    await finish()
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'read-alone', firstCorrect: true, firstResponse: [activity.answer], independent: true }))
    remount()
    const second = render(activity)
    act(() => host.querySelector<HTMLButtonElement>('.kids-read-aloud')!.click())
    expect(host.querySelector('.kids-read-aloud')?.getAttribute('aria-pressed')).toBe('true')
    expect(second.play).toHaveBeenCalledWith(activity.pages[0].audio)
    click('Next page'); expect(second.play).toHaveBeenCalledWith(activity.pages[1].audio)
    click('To the question'); click(`Picture 1: ${activity.choices[0].imageAlt}`)
    await finish()
    expect(second.onComplete).toHaveBeenCalledWith(expect.objectContaining({ independent: false, assisted: true }))
  })

  it('say-picture: no model audio before speaking; without a recognizer it is practice only', async () => {
    const activity = of('say-picture')
    const { play, onComplete } = render(activity)
    expect(button('Hear Moru')).toBeUndefined()
    click('I said it')
    expect(play).not.toHaveBeenCalled()
    click('Hear Moru'); expect(play).toHaveBeenCalledWith(activity.target.audio)
    await finish()
    expect(onComplete).toHaveBeenCalledWith({ activityId: activity.id, kind: 'say-picture', firstCorrect: null, assisted: false, independent: false })
  })

  it('say-picture: recognizer hearing the word the first time is an independent success', async () => {
    configureSpeech({ available: async () => true, listen: async () => ['car'], stop: async () => {} })
    const activity = of('say-picture')
    const { play, onComplete } = render(activity)
    await act(async () => {})
    await act(async () => button('모루에게 말하기')!.click())
    expect(play).not.toHaveBeenCalled()
    await finish()
    expect(onComplete).toHaveBeenCalledWith({ activityId: activity.id, kind: 'say-picture', firstCorrect: true, assisted: false, independent: true })
  })

  it('say-frame: child picks a picture word, then speaks the frame', async () => {
    const activity = of('say-frame')
    const { onComplete } = render(activity)
    expect(host.querySelector('.kids-build-line')?.textContent).toBe('I like ___.')
    click('Pick cake')
    expect(host.querySelector('.kids-build-line')?.textContent).toBe('I like cake.')
    click('I said it')
    await finish()
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'say-frame', firstCorrect: null }))
  })

  it('say-frame retell: three scenes, one sentence each', async () => {
    const activity: KidsActivity = { ...of('say-frame'), retell: [1, 2, 3].map(n => ({ image: `/kids/media/books/the-race-b0cfe86a/page-0${n}.webp`, imageAlt: `장면 ${n}`, keywords: ['race'] })) }
    const { onComplete } = render(activity)
    for (let scene = 0; scene < 2; scene++) { click('I said it'); await finish('Next picture') }
    click('I said it'); await finish()
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'say-frame', firstCorrect: null, independent: false }))
  })

  it('write-picture: letters are not shown in the prompt; response is the letters', async () => {
    const activity = of('write-picture')
    const { onComplete } = render(activity)
    expect(host.querySelector('.kids-prompt')?.textContent ?? '').not.toContain('bed')
    for (const letter of ['b', 'e', 'd']) click(`글자 ${letter}`)
    await finish()
    expect(onComplete).toHaveBeenCalledWith({ activityId: activity.id, kind: 'write-picture', firstCorrect: true, assisted: false, firstResponse: ['b', 'e', 'd'], independent: true })
  })

  it('write-frame: any allowed sentence is correct', async () => {
    const activity = of('write-frame')
    for (const order of [['cake', 'and', 'milk'], ['milk', 'and', 'cake']]) {
      remount()
      const { onComplete } = render(activity)
      for (const piece of order) click(`Word ${piece}`)
      await finish()
      expect(onComplete).toHaveBeenCalledWith({ activityId: activity.id, kind: 'write-frame', firstCorrect: true, assisted: false, firstResponse: order, independent: true })
    }
  })

  it('write-frame: a sentence outside the list is a wrong first response', async () => {
    const activity = of('write-frame')
    const { onComplete } = render(activity)
    for (const piece of ['and', 'cake', 'milk']) click(`Word ${piece}`)
    expect(host.querySelector('.kids-write-frame')?.getAttribute('data-state')).toBe('retry')
    for (const piece of ['cake', 'and', 'milk']) click(`Word ${piece}`)
    await finish()
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ firstCorrect: false, firstResponse: ['and', 'cake', 'milk'] }))
  })
})
