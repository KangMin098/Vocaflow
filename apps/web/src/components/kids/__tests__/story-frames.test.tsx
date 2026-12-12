// apps/web/src/components/kids/__tests__/story-frames.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, isCourseReady, rime, validRhymeMatch, validSceneOrder, validSentenceBlank, type KidsActivity, type KidsCourse, type KidsWord } from '../contracts'
import { KidsActivityView } from '../Activities'
import { readPickActivity, rhymeMatchActivity, sceneOrderActivity, sentenceBlankActivity } from '@/lib/play-content/letter-frames'
import { scoredWords } from '@/app/kids/_data/word-memory'

const kid = (word: string) => ({ word, ko: `${word}-ko`, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'
const pool = ['cat', 'hat', 'sun', 'dog', 'moon'].map(kid)
const scene = (n: number) => ({ image: `/kids/media/i/${n}.webp`, imageAlt: `장면 ${n}`, audio: `/kids/media/a/${n}.mp3` })

describe('builders and contracts', () => {
  it('rime takes the last vowel group to the end', () => {
    expect(rime('cat')).toBe('at'); expect(rime('moon')).toBe('oon'); expect(rime('xyz')).toBeNull()
  })
  it('rhyme-match has exactly one rhyming choice and never the target', () => {
    const activity = rhymeMatchActivity(kid('cat'), pool, 'r', guide)!
    expect(activity.answer).toBe('hat')
    expect(activity.choices.map(word => word.word)).not.toContain('cat')
    expect(validRhymeMatch(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(['hat'])
    expect(scoredWords(activity)).toEqual([])
    expect(rhymeMatchActivity(kid('dog'), pool, 'r2', guide)).toBeNull()
    expect(validRhymeMatch({ ...activity, choices: [kid('hat'), kid('cat')] })).toBe(false)
  })
  it('read-pick scores the written word', () => {
    const activity = readPickActivity(kid('sun'), pool, 'p', guide)!
    expect(activity.choices.map(word => word.word)).toContain('sun')
    expect(new Set(activity.choices.map(word => word.word)).size).toBe(activity.choices.length)
    expect(scoredWords(activity)).toEqual(['sun'])
  })
  it('scene-order never starts solved and grades the image order', () => {
    const activity = sceneOrderActivity([scene(1), scene(2), scene(2), scene(3), scene(4)], 'o', guide)!
    expect(activity.scenes.map(item => item.image)).toEqual([1, 2, 3].map(n => scene(n).image))
    expect(validSceneOrder(activity)).toBe(true)
    expect(validSceneOrder({ ...activity, shown: [0, 1, 2] })).toBe(false)
    expect(expectedActivityResponse(activity)).toEqual(activity.scenes.map(item => item.image))
    expect(sceneOrderActivity([scene(1)], 'o2', guide)).toBeNull()
  })
  it('sentence-blank blanks a page word that is in the sentence', () => {
    const activity = sentenceBlankActivity({ audio: '/kids/media/a/p.mp3', words: [kid('moon')], line: { text: 'Look at the moon!' } }, pool, 'b', guide)!
    expect(activity.blank).toBe(3)
    expect(validSentenceBlank(activity)).toBe(true)
    expect(activity.choices.map(word => word.word)).toContain('moon')
    expect(scoredWords(activity)).toEqual(['moon'])
    expect(sentenceBlankActivity({ audio: '/kids/media/a/p.mp3', words: [kid('moon')] }, pool, 'b2', guide)).toBeNull()
  })
  it('course readiness accepts the new frames', () => {
    const activities = [rhymeMatchActivity(kid('cat'), pool, 'a1', guide)!, readPickActivity(kid('sun'), pool, 'a2', guide)!, sceneOrderActivity([scene(1), scene(2), scene(3)], 'a3', guide)!, sentenceBlankActivity({ audio: '/kids/media/a/p.mp3', words: [kid('moon')], line: { text: 'The moon.' } }, pool, 'a4', guide)!, { id: 'a5', kind: 'repeat', target: kid('dog'), instruction: 'x', instructionAudio: guide } as KidsActivity]
    const course: KidsCourse = { id: 'c', revision: 'r', title: 't', welcomeAudio: guide, completeAudio: guide, activities }
    expect(isCourseReady(course, new Set(pool.map(word => word.word)))).toBe(true)
  })
})

describe('views', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  const render = (activity: KidsActivity) => { const onComplete = vi.fn(); act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />)); return onComplete }
  const click = (selector: string) => act(() => host.querySelector<HTMLButtonElement>(selector)!.click())
  it('read-pick: listening before choosing marks help', () => {
    const onComplete = render(readPickActivity(kid('sun'), pool, 'p', guide)!)
    click('.kids-prompt'); click('.kids-answer[aria-label="sun-ko 그림"]'); click('.kids-response-dock button')
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'read-pick', firstCorrect: true, assisted: true }))
  })
  it('scene-order: placing in story order completes, wrong order resets', () => {
    const activity = sceneOrderActivity([scene(1), scene(2), scene(3)], 'o', guide)!
    const onComplete = render(activity)
    const button = (n: number) => `.kids-answer[aria-label="장면 놓기: 장면 ${n}"]`
    click(button(2)); click(button(1)); click(button(3))
    expect(host.querySelectorAll('.kids-scene-slot[data-filled]')).toHaveLength(0)
    for (const n of [1, 2, 3]) click(button(n))
    click('.kids-response-dock button')
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'scene-order', firstCorrect: false, assisted: false }))
  })
  it('sentence-blank fills the blank when solved', () => {
    const activity = sentenceBlankActivity({ audio: '/kids/media/a/p.mp3', words: [kid('moon')], line: { text: 'Look at the moon!' } }, pool, 'b', guide)!
    render(activity)
    expect(host.querySelector('[data-blank]')!.textContent).toContain('____')
    click('.kids-answer[aria-label="moon-ko 그림"]')
    expect(host.querySelector('[data-blank]')!.textContent).toContain('moon!')
  })
})
