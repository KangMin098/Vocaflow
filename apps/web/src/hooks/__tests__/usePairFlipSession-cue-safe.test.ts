// apps/web/src/hooks/__tests__/usePairFlipSession-cue-safe.test.ts
// apps/web/src/hooks/__tests__/usePairFlipSession-cue-safe.test.ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PairFlipMockWord } from '@/components/pairflip/mock-data'

const d = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, effects: [] as { deps?: unknown[]; cleanup?: () => void }[], effectCursor: 0, pending: [] as (() => void)[] }))
vi.mock('react', () => ({
  useState: (initial: unknown) => {
    const index = d.cursor++
    if (!(index in d.slots)) d.slots[index] = typeof initial === 'function' ? initial() : initial
    return [d.slots[index], (value: unknown) => { d.slots[index] = typeof value === 'function' ? value(d.slots[index]) : value }]
  },
  useRef: (initial: unknown) => { const index = d.cursor++; if (!(index in d.slots)) d.slots[index] = { current: initial }; return d.slots[index] },
  useMemo: (create: () => unknown) => create(),
  useCallback: (callback: unknown) => callback,
  useEffect: (create: () => (() => void) | undefined, deps?: unknown[]) => {
    const index = d.effectCursor++; const previous = d.effects[index]
    if (!previous || !deps || deps.some((value, i) => !Object.is(value, previous.deps?.[i]))) {
      d.pending.push(() => { previous?.cleanup?.(); d.effects[index] = { deps, cleanup: create() } })
    }
  },
}))
import { usePairFlipSession } from '../usePairFlipSession'
const pool = (n: number): PairFlipMockWord[] => Array.from({ length: n }, (_, i) => ({ pairId: `p${i}`, word: `word${i}`, meaning: `meaning${i}` }))
type Options = Parameters<typeof usePairFlipSession>[0]
const render = (options: Options) => {
  d.cursor = 0; d.effectCursor = 0
  // eslint-disable-next-line react-hooks/rules-of-hooks -- deterministic actual hook driver; mounted React checked separately
  const result = usePairFlipSession(options)
  d.pending.splice(0).forEach(effect => effect())
  return result
}
beforeEach(() => { d.slots = []; d.effects = []; d.pending = []; vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-31T01:00:00Z')); vi.spyOn(Math, 'random').mockReturnValue(0) })
afterEach(() => { d.effects.forEach(e => e.cleanup?.()); vi.useRealTimers(); vi.restoreAllMocks() })

it('ambiguous real-sized pool is inert: no cards, timer, grade, hint or completion', () => {
  const onComplete = vi.fn(); const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4).map(p => ({ ...p, meaning: 'same' })), onComplete }
  const initial = render(options)
  expect(initial.preparationBlocked).toBe(true); expect(initial.session.cards).toEqual([]); expect(initial.isClickable).toBe(false)
  initial.handleCardClick('p0-w'); initial.handleCardClick('p0-m'); initial.useHint()
  vi.advanceTimersByTime(200000)
  const later = render(options)
  expect(later.remainingTime).toBe(initial.remainingTime); expect(later.session.totalAttempts).toBe(0); expect(later.session.hintsUsed).toBe(0); expect(later.session.score).toBe(0); expect(onComplete).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0)
})
it('safe later source supplies full real board, equal rerender keeps cards/progress', () => {
  const source = [...pool(4).map(p => ({ ...p, meaning: 'same' })), ...pool(4).map(p => ({ ...p, pairId: `later${p.pairId}`, word: `later${p.word}` }))]
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: source }
  const first = render(options); expect(first.preparationBlocked).toBe(false); expect(first.session.cards).toHaveLength(8)
  first.handleCardClick('p0-w'); render(options).handleCardClick('p0-m')
  const matched = render({ ...options, pairs: structuredClone(source) })
  expect(matched.session.matchedPairs).toBe(1); expect(matched.session.score).toBe(100)
  expect(matched.session.cards.map(c => c.pairId)).toEqual(first.session.cards.map(c => c.pairId))
})
it('replaced/in-place-mutated pool invalidates old callbacks and delayed match/hint permanently', () => {
  const source = pool(4); const onComplete = vi.fn(); const options: Options = { level: 'easy', mode: 'word_meaning', pairs: source, onComplete }
  const old = render(options); old.handleCardClick('p0-w'); render(options).handleCardClick('p0-m'); render(options)
  source[0].meaning = source[1].meaning
  expect(render(options).preparationBlocked).toBe(true)
  old.handleCardClick('p1-w'); old.handleCardClick('p1-m'); old.useHint(); vi.advanceTimersByTime(200000)
  expect(render(options).session.totalAttempts).toBe(1); expect(onComplete).not.toHaveBeenCalled()
  source[0].meaning = 'meaning0'
  expect(render(options).preparationBlocked).toBe(true)
})
it('valid matching flow wins/completes once and keeps original pair IDs', () => {
  const onComplete = vi.fn(); const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4), onComplete }
  for (let i = 0; i < 4; i++) { render(options).handleCardClick(`p${i}-w`); render(options).handleCardClick(`p${i}-m`); render(options); vi.advanceTimersByTime(2000); render(options) }
  expect(onComplete).toHaveBeenCalledTimes(1); expect(onComplete.mock.calls[0][0].phase).toBe('won'); expect(onComplete.mock.calls[0][0].pairResults.map((p: { pairId: string }) => p.pairId)).toEqual(['p0', 'p1', 'p2', 'p3'])
  const remainingAtWin = render(options).remainingTime
  vi.advanceTimersByTime(5000)
  expect(render(options).remainingTime).toBe(remainingAtWin)
  expect(onComplete).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
it('unmount makes captured callbacks inert and preserves undersized demo behavior', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(2) }; const old = render(options)
  expect(old.preparationBlocked).toBe(false); expect(old.session.cards).toHaveLength(8)
  d.effects.forEach(e => e.cleanup?.()); old.useHint(); old.handleCardClick(old.session.cards[0].id)
  expect((d.slots[0] as { hintsUsed: number }).hintsUsed).toBe(0)
})
it('valid mismatch and hint retain timing while equivalent rerenders do not reset the clock', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  const first = render(options); first.handleCardClick('p0-w'); render(options).handleCardClick('p1-m')
  expect(render(options).session.phase).toBe('mismatched')
  vi.advanceTimersByTime(3000)
  const next = render({ ...options, pairs: structuredClone(options.pairs) })
  expect(next.session.phase).toBe('idle'); expect(next.remainingTime).toBeLessThan(first.remainingTime)
  next.useHint(); expect(render(options).session.hintsUsed).toBe(1)
  vi.advanceTimersByTime(1000); expect(render(options).session.cards.some(c => c.state === 'flipped')).toBe(false)
})
it('keeps the countdown running across first reveal and mismatch feedback', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  const initial = render(options)
  vi.advanceTimersByTime(500)
  initial.handleCardClick('p0-w')
  expect(render(options).session.phase).toBe('reveal_first')
  vi.advanceTimersByTime(400)
  render(options).handleCardClick('p1-m')
  expect(render(options).session.phase).toBe('mismatched')
  vi.advanceTimersByTime(100)
  expect(render(options).remainingTime).toBe(initial.remainingTime - 1)
})
it('keeps the same clock when matched feedback returns to the next round', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  const initial = render(options)
  vi.advanceTimersByTime(500)
  initial.handleCardClick('p0-w'); render(options).handleCardClick('p0-m')
  expect(render(options).session.phase).toBe('matched')
  vi.advanceTimersByTime(700)
  expect(render(options).session.phase).toBe('idle')
  vi.advanceTimersByTime(800)
  expect(render(options).remainingTime).toBe(initial.remainingTime - 2)
})
it('pauses the clock during account recheck and resumes only its remaining time', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  const initial = render(options)
  vi.advanceTimersByTime(1000)
  expect(render({ ...options, paused: true }).remainingTime).toBe(initial.remainingTime - 1)
  vi.advanceTimersByTime(5000)
  expect(render({ ...options, paused: true }).remainingTime).toBe(initial.remainingTime - 1)
  render(options)
  vi.advanceTimersByTime(1000)
  expect(render(options).remainingTime).toBe(initial.remainingTime - 2)
})
it('stops the countdown and completes only once after time expires', () => {
  const onComplete = vi.fn()
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4), onComplete }
  const initial = render(options)
  vi.advanceTimersByTime(initial.remainingTime * 1000)
  expect(render(options).session.phase).toBe('lost')
  vi.advanceTimersByTime(5000)
  expect(render(options).remainingTime).toBe(0)
  expect(onComplete).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
it('changed level/mode latches neutral state and cannot silently reuse the old board', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(10) }
  render(options)
  const next = render({ ...options, level: 'master' })
  expect(next.preparationBlocked).toBe(true); expect(next.session.cards).toEqual([])
  expect(render(options).preparationBlocked).toBe(true)
})
it('expires a token-owned hint during account recheck and does not revive it on same-account return', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  render(options).useHint()
  expect(render(options).session.cards.filter(c => c.state === 'flipped')).toHaveLength(2)
  vi.advanceTimersByTime(500)
  const paused = render({ ...options, paused: true })
  paused.useHint(); paused.handleCardClick('p0-w')
  vi.advanceTimersByTime(500)
  const during = render({ ...options, paused: true })
  expect(during.session.cards.filter(c => c.state === 'flipped')).toHaveLength(0)
  expect(during.session.hintsUsed).toBe(1); expect(during.session.totalAttempts).toBe(0)
  const resumed = render(options)
  expect(resumed.session.cards.filter(c => c.state === 'flipped')).toHaveLength(0)
  expect(resumed.session.hintsUsed).toBe(1)
})
it('pending hint expiry cannot mutate an invalidated or unmounted session', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  render(options).useHint(); const hinted = render(options).session.cards
  render({ ...options, pairs: pool(4).map(p => ({ ...p, meaning: 'same' })) })
  vi.advanceTimersByTime(1000)
  expect((d.slots[0] as { cards: unknown }).cards).toBe(hinted)
  d.effects.forEach(e => e.cleanup?.())
  expect((d.slots[0] as { cards: unknown }).cards).toBe(hinted)
})
it('pending hint expiry is inert after unmount even when the pool was valid', () => {
  const options: Options = { level: 'easy', mode: 'word_meaning', pairs: pool(4) }
  render(options).useHint(); const hinted = render(options).session.cards
  d.effects.forEach(e => e.cleanup?.())
  vi.advanceTimersByTime(1000)
  expect((d.slots[0] as { cards: unknown }).cards).toBe(hinted)
})
