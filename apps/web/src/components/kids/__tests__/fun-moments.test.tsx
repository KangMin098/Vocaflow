// apps/web/src/components/kids/__tests__/fun-moments.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readBest, recommendMode, recordBest, writeGhost } from '@/lib/play-content/ghost-run'
import { PlayCombo } from '../PlayCombo'
import { PlayGhostRun } from '../PlayGhostRun'
import { PlayBurst } from '../PlayBurst'

describe('best record', () => {
  beforeEach(() => localStorage.clear())
  it('keeps only a better ratio and never records zero', () => {
    expect(recordBest('m', { got: 0, total: 5 })).toBe(false)
    expect(readBest('m')).toBeNull()
    expect(recordBest('m', { got: 2, total: 5 })).toBe(true)
    expect(recordBest('m', { got: 2, total: 5 })).toBe(false)
    expect(recordBest('m', { got: 1, total: 2 })).toBe(true)
    expect(readBest('m')).toEqual({ got: 1, total: 2 })
    localStorage.setItem('everyen-play-best:m', '{"got":7,"total":2}')
    expect(readBest('m')).toBeNull()
  })
})

describe('recommended game', () => {
  beforeEach(() => localStorage.clear())
  it('prefers an unplayed game, then the lowest own ratio', () => {
    expect(recommendMode([])).toBeNull()
    writeGhost('a', { got: 4, total: 5 })
    expect(recommendMode(['a', 'b', 'c'])).toBe('b')
    writeGhost('b', { got: 1, total: 5 })
    writeGhost('c', { got: 3, total: 5 })
    expect(recommendMode(['a', 'b', 'c'])).toBe('b')
  })
})

describe('views', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  it('combo shows count and cheers at 3, 5 and 8', () => {
    act(() => root.render(<PlayCombo count={2} />))
    expect(host.querySelector('.play-combo-cheer')).toBeNull()
    act(() => root.render(<PlayCombo count={3} />))
    expect(host.querySelector('.play-combo-cheer')!.textContent).toBe('잘한다!')
    act(() => root.render(<PlayCombo count={5} />))
    expect(host.querySelector('.play-combo')!.getAttribute('data-level')).toBe('hot')
    act(() => root.render(<PlayCombo count={9} />))
    expect(host.querySelector('.play-combo-cheer')!.textContent).toBe('최고야!')
    expect(host.querySelector('.play-combo-count')!.textContent).toBe('9')
  })
  it('result crowns a new best once and celebrates; zero gets no confetti', () => {
    act(() => root.render(<PlayGhostRun mode="m" run={{ got: 3, total: 5 }} done="끝" />))
    expect(host.querySelector('.play-ghost-crown')).not.toBeNull()
    expect(host.querySelector('.play-burst')).not.toBeNull()
    expect(readBest('m')).toEqual({ got: 3, total: 5 })
    act(() => root.unmount()); root = createRoot(host)
    act(() => root.render(<PlayGhostRun mode="m" run={{ got: 3, total: 5 }} done="끝" />))
    expect(host.querySelector('.play-ghost-crown')).toBeNull()
    act(() => root.unmount()); root = createRoot(host)
    act(() => root.render(<PlayGhostRun mode="z" run={{ got: 0, total: 5 }} done="끝" />))
    expect(host.querySelector('.play-burst')).toBeNull()
  })
  it('burst is decorative and deterministic', () => {
    act(() => root.render(<PlayBurst pieces={6} />))
    const burst = host.querySelector('.play-burst')!
    expect(burst.getAttribute('aria-hidden')).toBe('true')
    expect(burst.querySelectorAll('i')).toHaveLength(6)
  })
})
