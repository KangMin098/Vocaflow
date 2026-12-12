// apps/web/src/components/kids/__tests__/word-sort.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, validWordSort, type KidsWord } from '../contracts'
import { KidsActivityView } from '../Activities'
import { wordSortActivity } from '@/lib/play-content/letter-frames'
import { WORD_GROUPS, wordGroupOf } from '@/lib/play-content/word-groups'
import { scoredWords } from '@/app/kids/_data/word-memory'

const kid = (word: string) => ({ word, ko: `${word}-ko`, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'
const pool = ['cat', 'dog', 'cow', 'red', 'blue', 'green', 'tree'].map(kid)

describe('word groups', () => {
  it('puts each word in exactly one group', () => {
    const all = WORD_GROUPS.flatMap(group => [...group.words])
    expect(new Set(all).size).toBe(all.length)
    expect(wordGroupOf('cat')).toBe('animal'); expect(wordGroupOf('tree')).toBeNull()
  })
})

describe('word-sort', () => {
  it('builds two groups with examples kept out of the cards', () => {
    const activity = wordSortActivity(pool, 'k', 's', guide)!
    expect(activity.groups.map(group => group.id).sort()).toEqual(['animal', 'color'])
    expect(activity.words).toHaveLength(4)
    expect(validWordSort(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(activity.answer)
    expect(activity.words.every((word, index) => wordGroupOf(word.word) === activity.answer[index])).toBe(true)
    expect(scoredWords(activity)).toEqual([])
    expect(wordSortActivity(['cat', 'dog', 'cow', 'red'].map(kid), 'k', 's2', guide)).toBeNull()
  })
  it('rejects a card that is also a bin example', () => {
    const activity = wordSortActivity(pool, 'k', 's', guide)!
    expect(validWordSort({ ...activity, words: [activity.groups[0].example, ...activity.words.slice(1)] })).toBe(false)
  })
  describe('view', () => {
    let host: HTMLDivElement, root: Root
    beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
    afterEach(() => { act(() => root.unmount()); host.remove() })
    it('first picks decide correctness; two misses light the right bin', () => {
      const activity = wordSortActivity(pool, 'k', 's', guide)!
      const onComplete = vi.fn()
      act(() => root.render(<KidsActivityView activity={activity} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />))
      const bin = (id: string) => host.querySelector<HTMLButtonElement>(`.kids-sort-bin[aria-label="${activity.groups.find(group => group.id === id)!.ko} 바구니"]`)!
      const other = (id: string) => activity.groups.find(group => group.id !== id)!.id
      act(() => bin(other(activity.answer[0])).click()); act(() => bin(other(activity.answer[0])).click())
      expect(bin(activity.answer[0]).dataset.choiceState).toBe('hint')
      for (const id of activity.answer) act(() => bin(id).click())
      act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
      expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'word-sort', firstCorrect: false, assisted: true }))
    })
  })
})
