// apps/web/src/components/kids/__tests__/build-frames.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, validReadMatch, validSentenceBuild, validWordChange, type KidsActivity, type KidsWord } from '../contracts'
import { KidsActivityView } from '../Activities'
import { readMatchActivity, sentenceBuildActivity, wordChangeActivity } from '@/lib/play-content/letter-frames'
import { scoredWords } from '@/app/kids/_data/word-memory'

const kid = (word: string) => ({ word, ko: `${word}-ko`, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'
const page = (text?: string) => ({ audio: '/kids/media/a/p.mp3', ...(text ? { line: { text } } : {}) })

describe('builders and contracts', () => {
  it('word-change turns a one-letter partner into the target', () => {
    const activity = wordChangeActivity(kid('hat'), ['cat', 'dog', 'hat'].map(kid), 'w', guide)!
    expect(activity.from.word).toBe('cat'); expect(activity.index).toBe(0); expect(activity.answer).toBe('h')
    expect(activity.choices.map(item => item.letter)).not.toContain('c')
    expect(validWordChange(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(['h'])
    expect(scoredWords(activity)).toEqual(['hat'])
    expect(wordChangeActivity(kid('sun'), ['dog', 'moon'].map(kid), 'w2', guide)).toBeNull()
  })
  it('sentence-build keeps the sentence and never starts in order', () => {
    const activity = sentenceBuildActivity(page('I see a cat.'), 'b', guide)!
    expect(activity.pieces).toEqual(['I', 'see', 'a', 'cat.'])
    expect(validSentenceBuild(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(activity.pieces)
    expect(sentenceBuildActivity(page('Sun. Moon.'), 'b2', guide)).toBeNull()
    expect(sentenceBuildActivity(page('a cat and a dog'), 'b3', guide)).toBeNull()
    expect(sentenceBuildActivity(page(), 'b4', guide)).toBeNull()
    expect(sentenceBuildActivity(page('Look! Here comes Lucky.'), 'b5', guide)!.pieces).toEqual(['Here', 'comes', 'Lucky.'])
  })
  it('read-match takes up to three distinct words and scores them all', () => {
    const activity = readMatchActivity(['cat', 'cat', 'sun', 'dog', 'moon'].map(kid), 'm', guide)!
    expect(activity.words.map(word => word.word)).toEqual(['cat', 'sun', 'dog'])
    expect(validReadMatch(activity)).toBe(true)
    expect(validReadMatch({ ...activity, shown: [0, 1, 2] })).toBe(false)
    expect(scoredWords(activity)).toEqual(['cat', 'sun', 'dog'])
  })
})

describe('views', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  const render = (activity: KidsActivity) => { const onComplete = vi.fn(); act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />)); return onComplete }
  const click = (selector: string) => act(() => host.querySelector<HTMLButtonElement>(selector)!.click())
  it('sentence-build: wrong order resets, right order completes with first response', () => {
    const onComplete = render(sentenceBuildActivity(page('I see a cat.'), 'b', guide)!)
    const piece = (text: string) => `.kids-build-piece[aria-label="조각 ${text}"]`
    for (const text of ['see', 'I', 'a', 'cat.']) click(piece(text))
    expect(host.querySelector('.kids-build-line')!.textContent).toBe('…')
    for (const text of ['I', 'see', 'a', 'cat.']) click(piece(text))
    click('.kids-response-dock button')
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'sentence-build', firstCorrect: false, assisted: false, firstResponse: ['see', 'I', 'a', 'cat.'] }))
  })
  it('read-match: links each lit word, first picks decide correctness', () => {
    const onComplete = render(readMatchActivity(['cat', 'sun', 'dog'].map(kid), 'm', guide)!)
    const picture = (word: string) => `.kids-answer[aria-label="${word}-ko 그림"]`
    click(picture('sun')); click(picture('cat')); click(picture('sun')); click(picture('dog'))
    click('.kids-response-dock button')
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'read-match', firstCorrect: false, assisted: false, firstResponse: ['sun', 'sun', 'dog'] }))
  })
  it('word-change: shows the new word once solved', () => {
    render(wordChangeActivity(kid('hat'), ['cat', 'hat'].map(kid), 'w', guide)!)
    expect(host.querySelector('.kids-word-change .kids-spelling')!.textContent).toBe('cat')
    click('.kids-answer[aria-label="글자 h"]')
    expect(host.querySelector('.kids-word-change .kids-spelling')!.textContent).toBe('hat')
  })
})
