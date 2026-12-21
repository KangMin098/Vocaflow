// apps/web/src/components/kids/__tests__/gift-shelf.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { recordGiftWord } from '@/lib/play-content/gift'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { PlayGiftShelf, shelfTier } from '../PlayGiftShelf'
import { cheerOf } from '../PlayCombo'

describe('gift shelf', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  it('tiers at 5 and 10 cards', () => {
    expect(shelfTier(4)).toBeNull()
    expect(shelfTier(5)).toBe('silver')
    expect(shelfTier(10)).toBe('gold')
  })
  it('shows the newest card first with NEW and plays it', () => {
    const [first, second] = Object.keys(PLAY_WORDS)
    recordGiftWord(first); recordGiftWord(second)
    const played: string[] = []
    act(() => root.render(<PlayGiftShelf play={src => { played.push(src) }} />))
    const cards = host.querySelectorAll<HTMLButtonElement>('.play-gift-shelf-card')
    expect(cards).toHaveLength(2)
    expect(cards[0].getAttribute('data-new')).toBe('true')
    expect(cards[0].textContent).toContain(second)
    expect(host.querySelector('.play-gift-shelf-goal')!.textContent).toContain('Next: Silver shelf!')
    act(() => cards[0].click())
    expect(played).toEqual([PLAY_WORDS[second].audio])
    expect(cards[0].getAttribute('data-playing')).toBe('true')
  })
  it('combo keeps cheering past 12', () => {
    expect(cheerOf(12)).toBe('반짝 왕!')
  })
})
