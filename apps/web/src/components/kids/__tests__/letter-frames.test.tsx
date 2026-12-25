// apps/web/src/components/kids/__tests__/letter-frames.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, validLetterFrame, type KidsWord } from '../contracts'
import { KidsActivityView } from '../Activities'
import { letterTilesActivity, missingLetterActivity } from '@/lib/play-content/letter-frames'
import { scoredWords } from '@/app/kids/_data/word-memory'
import { ACTIVITY_REGISTRY } from '../activities/registry'
import { PaperScreenContext } from '../papercut/screen-context'

const kid = (word: string) => ({ word, ko: word, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'

describe('letter frame builders and contract', () => {
  it('missing letter blanks the first non-initial vowel with three same-kind choices', () => {
    const activity = missingLetterActivity(kid('cat'), 'm1', guide)!
    expect(activity.index).toBe(1); expect(activity.answer).toBe('a')
    expect(activity.choices).toHaveLength(3)
    expect(activity.choices.every(choice => 'aeiou'.includes(choice.letter))).toBe(true)
    expect(validLetterFrame(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(['a'])
    expect(scoredWords(activity)).toEqual(['cat'])
    expect(missingLetterActivity(kid('ox'), 'm2', guide)).toBeNull()
  })
  it('letter tiles are a fixed shuffle that never starts solved', () => {
    for (const word of ['sun', 'moon', 'cup', 'bear', 'egg']) {
      const activity = letterTilesActivity(kid(word), 't', guide)!
      expect(activity.tiles.map(tile => tile.letter).join('')).not.toBe(word)
      expect([...activity.tiles.map(tile => tile.letter)].sort().join('')).toBe([...word].sort().join(''))
      expect(validLetterFrame(activity)).toBe(true)
      expect(expectedActivityResponse(activity)).toEqual([...word])
    }
    expect(letterTilesActivity(kid('family'), 't', guide)).toBeNull()
  })
  it('rejects malformed frames', () => {
    const activity = missingLetterActivity(kid('dog'), 'm', guide)!
    expect(validLetterFrame({ ...activity, answer: 'x' })).toBe(false)
    expect(validLetterFrame({ ...activity, choices: [{ letter: 'o' }] })).toBe(false)
    expect(validLetterFrame({ ...activity, choices: [{ letter: 'o', audio: 'https://x/a.wav' }, { letter: 'a' }] })).toBe(false)
    const tiles = letterTilesActivity(kid('dog'), 't', guide)!
    expect(validLetterFrame({ ...tiles, tiles: [{ letter: 'd' }, { letter: 'o' }, { letter: 'g' }] })).toBe(false)
    expect(validLetterFrame({ ...tiles, tiles: [{ letter: 'd' }, { letter: 'g' }] })).toBe(false)
  })
  it('registers both frames as response activities', () => {
    expect(ACTIVITY_REGISTRY['missing-letter'].evidence).toBe('response')
    expect(ACTIVITY_REGISTRY['letter-tiles'].evidence).toBe('response')
  })
})

describe('letter frame views', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  const button = (label: string) => Array.from(host.querySelectorAll<HTMLButtonElement>('button')).filter(item => item.getAttribute('aria-label') === label && !item.disabled)[0]
  it('letter tiles: a wrong first build is the first response, then two misses hint the next tile', () => {
    const onComplete = vi.fn()
    const activity = letterTilesActivity(kid('dog'), 't', guide)!
    act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} onComplete={onComplete} />))
    const build = (order: string[]) => { for (const letter of order) act(() => button(`글자 ${letter}`).click()) }
    build(['g', 'o', 'd'])
    expect(host.querySelectorAll('.kids-tile-slot[data-filled]')).toHaveLength(0)
    build(['o', 'd', 'g'])
    expect(host.querySelector('[data-choice-state=hint]')?.getAttribute('aria-label')).toBe('글자 d')
    build(['d', 'o', 'g'])
    act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button:not(.kids-blend)')!.click())
    expect(onComplete).toHaveBeenCalledWith({ independent: true, activityId: 't', kind: 'letter-tiles', firstCorrect: false, assisted: true, firstResponse: ['g', 'o', 'd'] })
    expect(host.querySelector('.kids-blend')?.getAttribute('aria-label')).toBe('글자 소리를 이어 붙여 dog 듣기')
  })
  it('letter tiles on the paper stage (27차): same judgement and record, cut-paper tiles instead of the old cards', () => {
    const onComplete = vi.fn()
    const activity = letterTilesActivity(kid('dog'), 't', guide)!
    act(() => root.render(<PaperScreenContext.Provider value="activity"><KidsActivityView activity={activity} play={vi.fn()} onComplete={onComplete} /></PaperScreenContext.Provider>))
    expect(host.querySelector('.pc-tiles')).not.toBeNull()
    expect(host.querySelector('.kids-letter-tiles, .kids-answer, .kids-card-art')).toBeNull()
    const build = (order: string[]) => { for (const letter of order) act(() => button(`글자 ${letter}`).click()) }
    build(['g', 'o', 'd'])
    expect(host.querySelectorAll('.pc-tiles-slot[data-filled]')).toHaveLength(0)
    expect(host.querySelector('.pc-tiles')?.getAttribute('data-state')).toBe('retry')
    build(['o', 'd', 'g'])
    expect(host.querySelector('.pc-tile[data-choice-state=hint]')?.getAttribute('aria-label')).toBe('글자 d')
    build(['d', 'o', 'g'])
    expect(host.querySelectorAll('.pc-tiles-slot[data-filled]')).toHaveLength(3)
    expect(host.querySelector('.kids-blend')?.getAttribute('aria-label')).toBe('글자 소리를 이어 붙여 dog 듣기')
    act(() => host.querySelector<HTMLButtonElement>('.pc-tiles-dock .kids-next')!.click())
    expect(onComplete).toHaveBeenCalledWith({ independent: true, activityId: 't', kind: 'letter-tiles', firstCorrect: false, assisted: true, firstResponse: ['g', 'o', 'd'] })
  })
  it('missing letter: shows the blank word and records an unassisted first correct pick', () => {
    const onComplete = vi.fn()
    const activity = missingLetterActivity(kid('sun'), 'm', guide)!
    act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} onComplete={onComplete} />))
    expect(host.querySelector('.kids-missing-word')?.textContent).toBe('s_n')
    act(() => button('글자 u').click())
    expect(host.querySelector('.kids-missing-word')?.textContent).toBe('sun')
    act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
    expect(onComplete).toHaveBeenCalledWith({ independent: true, activityId: 'm', kind: 'missing-letter', firstCorrect: true, assisted: false, firstResponse: ['u'] })
  })
})
