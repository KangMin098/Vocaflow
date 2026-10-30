// apps/web/src/hooks/__tests__/usePairFlipSession-hint.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Node-only state driver: run the actual hook and functional state updates;
// browser verification covers React rendering/effects independently.
const driver = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, replay: false }))
vi.mock('react', () => ({
  useState: (initial: unknown) => {
    const index = driver.cursor++
    if (!(index in driver.slots)) driver.slots[index] = typeof initial === 'function' ? initial() : initial
    return [driver.slots[index], (value: unknown) => {
      if (driver.replay && typeof value === 'function') value(driver.slots[index])
      driver.slots[index] = typeof value === 'function' ? value(driver.slots[index]) : value
    }]
  },
  useRef: (initial: unknown) => {
    const index = driver.cursor++
    if (!(index in driver.slots)) driver.slots[index] = { current: initial }
    return driver.slots[index]
  },
  useMemo: (create: () => unknown) => create(),
  useCallback: (callback: unknown) => callback,
  useEffect: () => undefined,
}))

import { usePairFlipSession } from '../usePairFlipSession'

const render = () => {
  driver.cursor = 0
  // eslint-disable-next-line react-hooks/rules-of-hooks -- deterministic Node hook driver; real React covered in browser
  return usePairFlipSession({ level: 'easy', mode: 'word_meaning' })
}
const visible = () => render().session.cards.filter((card) => card.state === 'flipped')

beforeEach(() => {
  driver.slots = []
  driver.replay = false
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-10-30T00:00:00Z'))
  vi.spyOn(Math, 'random').mockReturnValue(0)
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('PairFlip hint expiry ownership', () => {
  it('does not let a rejected mismatch-phase call expire a later valid hint', () => {
    const first = render().session.cards[0]
    const wrong = render().session.cards.find((card) => card.pairId !== first.pairId)!
    render().handleCardClick(first.id)
    render().handleCardClick(wrong.id)
    expect(render().session.phase).toBe('mismatched')
    render().useHint()
    expect(render().session.hintsUsed).toBe(0)
    vi.advanceTimersByTime(500)
    // The Node driver does not run effects. Supply the existing mismatch-reset
    // transition so this test isolates expiry ownership, not game timing.
    const session = render().session
    driver.slots[0] = {
      ...session,
      phase: 'idle',
      selectedCardIds: [],
      cards: session.cards.map((card) => card.state === 'shaking'
        ? { ...card, state: 'covered' }
        : card),
    }
    render().useHint()
    const hintedIds = visible().map((card) => card.id)
    expect(hintedIds).toHaveLength(2)
    expect(render().session.hintsUsed).toBe(1)
    vi.advanceTimersByTime(500)
    expect(visible().map((card) => card.id)).toEqual(hintedIds)
    vi.advanceTimersByTime(499)
    expect(visible().map((card) => card.id)).toEqual(hintedIds)
    vi.advanceTimersByTime(1)
    expect(visible()).toHaveLength(0)
  })

  it('does not expire a later hint selected from a discarded updater evaluation', () => {
    const first = render()
    driver.replay = true
    vi.mocked(Math.random).mockReturnValueOnce(0).mockReturnValueOnce(0.99)
    first.useHint()
    const firstIds = visible().map((card) => card.id)
    vi.advanceTimersByTime(500)
    const second = render()
    vi.mocked(Math.random).mockReturnValueOnce(0).mockReturnValueOnce(0)
    second.useHint()
    const secondIds = visible().filter((card) => !firstIds.includes(card.id)).map((card) => card.id)
    expect(secondIds).toHaveLength(2)
    vi.advanceTimersByTime(500)
    expect(visible().map((card) => card.id)).toEqual(secondIds)
    vi.advanceTimersByTime(500)
    expect(visible()).toHaveLength(0)
  })

  it('keeps a second hint visible for its full second when hints overlap', () => {
    render().useHint()
    const firstIds = visible().map((card) => card.id)
    vi.advanceTimersByTime(500)
    render().useHint()
    const secondIds = visible().filter((card) => !firstIds.includes(card.id)).map((card) => card.id)
    expect(secondIds).toHaveLength(2)
    vi.advanceTimersByTime(500)
    expect(visible().map((card) => card.id)).toEqual(secondIds)
    vi.advanceTimersByTime(499)
    expect(visible().map((card) => card.id)).toEqual(secondIds)
    vi.advanceTimersByTime(1)
    expect(visible()).toHaveLength(0)
  })

  it('preserves the learner-selected first card on expiry', () => {
    const first = render().session.cards[0]
    render().handleCardClick(first.id)
    render().useHint()
    vi.advanceTimersByTime(1000)
    expect(visible().map((card) => card.id)).toEqual([first.id])
    expect(render().session.selectedCardIds).toEqual([first.id])
  })

  it('preserves matches completed while another pair is hinted', () => {
    render().useHint()
    const covered = render().session.cards.filter((card) => card.state === 'covered')
    const first = covered[0]
    const mate = covered.find((card) => card.pairId === first.pairId && card.id !== first.id)!
    render().handleCardClick(first.id)
    render().handleCardClick(mate.id)
    vi.advanceTimersByTime(1000)
    expect(render().session.cards.filter((card) => card.state === 'matched').map((card) => card.id)).toEqual([first.id, mate.id])
    expect(render().session.matchedPairs).toBe(1)
  })

  it('limits hints to two without a rejected third hiding an active hint', () => {
    render().useHint()
    vi.advanceTimersByTime(500)
    render().useHint()
    const score = render().session.score
    vi.advanceTimersByTime(250)
    render().useHint()
    expect(render().session.hintsUsed).toBe(2)
    expect(render().session.score).toBe(score)
    vi.advanceTimersByTime(250)
    expect(visible()).toHaveLength(2)
    vi.advanceTimersByTime(500)
    expect(visible()).toHaveLength(0)
  })
})
