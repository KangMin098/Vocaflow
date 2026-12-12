// apps/web/src/components/kids/__tests__/sight-pop.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, validSightPop } from '../contracts'
import { KidsActivityView } from '../Activities'
import { SIGHT_WORD_LIST, sightPopActivity } from '@/lib/play-content/sight-words'
import { scoredWords } from '@/app/kids/_data/word-memory'

const guide = '/kids/media/t/guide.wav'
const list = ['the', 'and', 'is', 'see', 'can'].map(word => ({ word, audio: `/kids/media/sight/${word}.mp3` }))

describe('sight-pop', () => {
  it('ships with no words until baked audio is verified', () => {
    expect(SIGHT_WORD_LIST).toEqual([])
  })
  it('builds four distinct bubbles including the heard word', () => {
    const activity = sightPopActivity(list[0], list, 's', guide)!
    expect(activity.bubbles).toHaveLength(4)
    expect(activity.bubbles).toContain('the')
    expect(validSightPop(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual(['the'])
    expect(scoredWords(activity)).toEqual([])
    expect(sightPopActivity(list[0], list.slice(0, 3), 's2', guide)).toBeNull()
    expect(validSightPop({ ...activity, audio: 'https://example.com/x.mp3' })).toBe(false)
  })
  describe('view', () => {
    let host: HTMLDivElement, root: Root
    beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
    afterEach(() => { act(() => root.unmount()); host.remove() })
    it('pops the heard word', () => {
      const onComplete = vi.fn()
      act(() => root.render(<KidsActivityView activity={sightPopActivity(list[0], list, 's', guide)!} play={vi.fn()} stopAudio={vi.fn()} onComplete={onComplete} />))
      act(() => host.querySelector<HTMLButtonElement>('.kids-answer[aria-label="풍선 the"]')!.click())
      act(() => host.querySelector<HTMLButtonElement>('.kids-response-dock button')!.click())
      expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ kind: 'sight-pop', firstCorrect: true, firstResponse: ['the'] }))
    })
  })
})
