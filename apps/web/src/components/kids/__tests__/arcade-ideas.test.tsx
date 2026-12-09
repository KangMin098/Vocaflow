// apps/web/src/components/kids/__tests__/arcade-ideas.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedActivityResponse, oddKey, validOddOneOut, type KidsWord } from '../contracts'
import { oddOneOutActivity } from '@/lib/play-content/letter-frames'
import { ghostPoint, readGhost, writeGhost } from '@/lib/play-content/ghost-run'
import { scoredWords } from '@/app/kids/_data/word-memory'
import { PlayGhostRun } from '../PlayGhostRun'

const kid = (word: string) => ({ word, ko: `${word}-ko`, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'

describe('odd-one-out', () => {
  it('groups three by first letter and adds one outsider', () => {
    const activity = oddOneOutActivity(['bat', 'bed', 'bus', 'sun', 'moon'].map(kid), 'k', 'o', guide)!
    expect(activity.rule).toBe('initial')
    expect(['sun', 'moon']).toContain(activity.answer)
    expect(activity.choices.filter(word => word.word !== activity.answer).every(word => oddKey('initial', word.word) === 'b')).toBe(true)
    expect(validOddOneOut(activity)).toBe(true)
    expect(expectedActivityResponse(activity)).toEqual([activity.answer])
    expect(scoredWords(activity)).toEqual([])
  })
  it('skips c/g initials and falls back to rimes', () => {
    const activity = oddOneOutActivity(['cat', 'car', 'cup', 'hat', 'mat', 'sun'].map(kid), 'k', 'o', guide)!
    expect(activity.rule).toBe('rime')
    expect(validOddOneOut(activity)).toBe(true)
    expect(oddOneOutActivity(['sun', 'dog'].map(kid), 'k', 'o', guide)).toBeNull()
  })
  it('keeps digraph starts apart from the plain letter', () => {
    expect(oddKey('initial', 'three')).toBe('th'); expect(oddKey('initial', 'ten')).toBe('t')
    const activity = oddOneOutActivity(['two', 'ten', 'three', 'toy', 'bag'].map(kid), 'k', 'o', guide)!
    expect(activity.choices.filter(word => word.word !== activity.answer).map(word => word.word)).not.toContain('three')
  })
  it('rejects a set with two outsiders', () => {
    const activity = oddOneOutActivity(['bat', 'bed', 'bus', 'sun'].map(kid), 'k', 'o', guide)!
    expect(validOddOneOut({ ...activity, choices: [kid('bat'), kid('bed'), kid('sun'), kid('moon')], answer: 'sun' })).toBe(false)
  })
})

describe('ghost run', () => {
  beforeEach(() => localStorage.clear())
  it('counts only first unassisted correct answers', () => {
    expect(ghostPoint({ firstCorrect: true, assisted: false })).toBe(1)
    expect(ghostPoint({ firstCorrect: true, assisted: true })).toBe(0)
    expect(ghostPoint({ firstCorrect: null, assisted: false })).toBe(0)
  })
  it('round-trips and rejects broken values', () => {
    writeGhost('m', { got: 2, total: 5 })
    expect(readGhost('m')).toEqual({ got: 2, total: 5 })
    localStorage.setItem('everyen-play-ghost:m', '{"got":9,"total":5}')
    expect(readGhost('m')).toBeNull()
    localStorage.setItem('everyen-play-ghost:m', 'x')
    expect(readGhost('m')).toBeNull()
  })
  it('survives a blocked storage', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readGhost('m')).toBeNull()
    spy.mockRestore()
  })
  describe('view', () => {
    let host: HTMLDivElement, root: Root
    beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
    afterEach(() => { act(() => root.unmount()); host.remove() })
    it('shows last time beside this time and never reads its own result back', () => {
      writeGhost('m', { got: 1, total: 3 })
      act(() => root.render(<PlayGhostRun mode="m" run={{ got: 2, total: 3 }} done="끝" />))
      act(() => root.render(<PlayGhostRun mode="m" run={{ got: 2, total: 3 }} done="끝" />))
      expect(host.querySelectorAll('[data-row]')).toHaveLength(2)
      expect(host.textContent).toContain('지난번 1개')
      expect(host.textContent).toContain('늘었어요')
      expect(readGhost('m')).toEqual({ got: 2, total: 3 })
    })
  })
})
