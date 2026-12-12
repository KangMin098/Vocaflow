// apps/web/src/components/kids/__tests__/duo-game.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/play-content/sfx', () => ({ sfx: vi.fn() }))
import { duoRounds, PlayDuoGame } from '../PlayDuoGame'
import { PLAY_WORDS } from '@/lib/play-content/words'

let host: HTMLDivElement, root: Root
beforeEach(() => { vi.useFakeTimers(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers() })
const words = ['cat', 'dog', 'cup', 'hat'].map(word => PLAY_WORDS[word])

describe('둘이 함께', () => {
  it('gives both players the same target in different orders', () => {
    const rounds = duoRounds(words)
    expect(rounds).toHaveLength(4)
    for (const round of rounds) {
      expect(round.top.map(w => w.word).sort()).toEqual(round.bottom.map(w => w.word).sort())
      expect(round.top.map(w => w.word)).not.toEqual(round.bottom.map(w => w.word))
    }
    expect(duoRounds(words.slice(0, 2))).toEqual([])
  })
  it('awards one shared star only when both players are right', async () => {
    const play = vi.fn()
    await act(async () => root.render(<PlayDuoGame words={words} play={play} />))
    expect(play).toHaveBeenLastCalledWith(PLAY_WORDS.cat.audio)
    const pickIn = (side: string, ko: string) => host.querySelector<HTMLButtonElement>(`[data-side=${side}] [aria-label="${ko} 고르기"]`)!.click()
    await act(async () => pickIn('top', PLAY_WORDS.dog.ko))
    expect(host.querySelector('[data-side=top]')!.textContent).toContain('다시 들어 볼까요?')
    await act(async () => pickIn('top', PLAY_WORDS.cat.ko))
    expect(host.querySelector('[aria-label="함께 모은 별 0개"]')).not.toBeNull()
    await act(async () => pickIn('bottom', PLAY_WORDS.cat.ko))
    expect(host.querySelector('[aria-label="함께 모은 별 1개"]')).not.toBeNull()
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(play).toHaveBeenLastCalledWith(PLAY_WORDS.dog.audio)
  })
  it('lets the pair choose how many rounds and restarts', async () => {
    await act(async () => root.render(<PlayDuoGame words={words} play={vi.fn()} />))
    expect(host.textContent).toContain('1/4')
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="3판 하기"]')!.click())
    expect(host.textContent).toContain('1/3')
    expect(host.querySelector('[aria-label="3판 하기"]')!.getAttribute('aria-pressed')).toBe('true')
  })
  it('speak mode: one says the word, the other picks; no auto sound', async () => {
    const play = vi.fn()
    await act(async () => root.render(<PlayDuoGame words={words} play={play} />))
    play.mockClear()
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="한 사람이 말하고 고르기"]')!.click())
    expect(play).not.toHaveBeenCalled()
    expect(host.querySelector('[aria-label="말하는 사람 판"]')).toBeTruthy()
    await act(async () => host.querySelector<HTMLButtonElement>(`[data-side=bottom] [aria-label="${PLAY_WORDS.cat.ko} 고르기"]`)!.click())
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(host.textContent).toContain('2/4')
  })
})
