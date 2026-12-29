// apps/web/src/components/kids/__tests__/pick-frames.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, type KidsActivity, type KidsWord } from '../contracts'
import { PaperIslandContext } from '../papercut/screen-context'
import { KidsActivityView } from '../Activities'
import { sentencePictureActivity, spellPickActivity } from '@/lib/play-content/letter-frames'
import { scoredWords } from '@/app/kids/_data/word-memory'

const kid = (word: string) => ({ word, ko: word, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'
const page = (n: number) => ({ audio: `/a/${n}.mp3`, image: `/i/${n}.png`, imageAlt: `장면 ${n}`, line: { text: `Line ${n}.` } })

describe('spell-pick builder', () => {
  it('makes two same-length wrong spellings, stable order, scored on the target', () => {
    const activity = spellPickActivity(kid('dog'), 's1', guide)!
    expect(activity.choices).toHaveLength(3)
    expect(new Set(activity.choices).size).toBe(3)
    expect(activity.choices).toContain('dog')
    expect(activity.choices.every(choice => choice.length === 3)).toBe(true)
    expect(spellPickActivity(kid('dog'), 's1', guide)!.choices).toEqual(activity.choices)
    expect(expectedActivityResponse(activity)).toEqual(['dog'])
    expect(scoredWords(activity)).toEqual(['dog'])
  })
  it('never offers another known word as a wrong spelling', () => {
    const known = new Set(['cat', 'cot'])
    const activity = spellPickActivity(kid('cat'), 's2', guide, known)!
    expect(activity.choices.filter(choice => choice !== 'cat').some(choice => known.has(choice))).toBe(false)
    expect(spellPickActivity(kid('ox'), 's3', guide)).toBeNull()
  })
})

describe('sentence-picture builder', () => {
  it('uses the page image as answer with distinct other scenes', () => {
    const activity = sentencePictureActivity(page(1), [page(1), page(2), page(3), page(2)], 'p1', guide)!
    expect(activity.answer).toBe('/i/1.png')
    expect(activity.text).toBe('Line 1.')
    expect(new Set(activity.choices.map(choice => choice.image)).size).toBe(activity.choices.length)
    expect(activity.choices.length).toBeGreaterThanOrEqual(2)
    expect(scoredWords(activity)).toEqual([])
    expect(sentencePictureActivity(page(1), [page(1)], 'p2', guide)).toBeNull()
  })
})

describe('pick views help ladder', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  function render(activity: KidsActivity) {
    const onComplete = vi.fn()
    act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />))
    return onComplete
  }
  it('folds a wrong spelling, then finishes with first-response evidence', () => {
    const activity = spellPickActivity(kid('dog'), 's1', guide)!
    const onComplete = render(activity)
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.kids-answer')]
    const wrong = buttons.find(button => button.getAttribute('aria-label') !== '철자 d o g')!
    act(() => wrong.click())
    expect(wrong.dataset.choiceState).toBe('out')
    act(() => buttons.find(button => button.getAttribute('aria-label') === '철자 d o g')!.click())
    act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'spell-pick', firstCorrect: false, assisted: false }))
  })
  it('shows phonics words in place of anonymous boxes without changing the first choice', () => {
    const choices: KidsWord[] = ['best', 'different', 'through'].map(word => ({ ...kid(word), value: 'box' }))
    const activity: KidsActivity = {
      id: 'test-blank', kind: 'sentence-blank', instruction: '고르기', instructionAudio: guide,
      text: 'You are my best friend.', audio: guide, blank: 3, target: choices[0], choices,
    }
    const onComplete = vi.fn()
    act(() => root.render(<PaperIslandContext.Provider value="phonics-island">
      <KidsActivityView activity={activity} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />
    </PaperIslandContext.Provider>))
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.kids-answer')]
    expect(buttons.map(b => b.getAttribute('aria-label'))).toEqual(choices.map(w => w.word))
    expect(host.querySelectorAll('.pc-sentence-option')).toHaveLength(3)
    expect(host.querySelector('.kids-answer svg')).toBeNull()
    act(() => buttons[1].click())
    act(() => buttons[0].click())
    act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ firstCorrect: false, firstResponse: ['different'] }))
  })
  it('swaps only the visible picture and keeps the authored sentence answer', () => {
    const original = '/kids/media/phonics-island/pics/kick.webp'
    const activity: KidsActivity = {
      id: 'i3-l11-u6-day-4-activity-1', kind: 'sentence-picture', instruction: '고르기', instructionAudio: guide,
      audio: guide, text: 'Look at the chocolate.', answer: '/kids/media/phonics-island/pics/chocolate.webp',
      choices: [
        { image: original, imageAlt: '차다 그림' },
        { image: '/kids/media/phonics-island/pics/track.webp', imageAlt: '경주로 그림' },
        { image: '/kids/media/phonics-island/pics/chocolate.webp', imageAlt: '초콜릿 그림' },
      ],
    }
    const onComplete = render(activity)
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.kids-answer')]
    expect(buttons[0].querySelector('img')?.getAttribute('src')).toBe('/kids/media/phonics-island/reviewed-r44/kick.webp')
    act(() => buttons[0].click())
    act(() => buttons[2].click())
    act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ firstCorrect: false, firstResponse: [original] }))
  })
  it('sentence-picture answers on the matching scene', () => {
    const activity = sentencePictureActivity(page(1), [page(2), page(3)], 'p1', guide)!
    const onComplete = render(activity)
    const index = activity.choices.findIndex(choice => choice.image === activity.answer)
    act(() => host.querySelectorAll<HTMLButtonElement>('.kids-answer')[index].click())
    act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'sentence-picture', firstCorrect: true, firstResponse: ['/i/1.png'] }))
  })
})
