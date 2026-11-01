// apps/web/src/components/pairflip/__tests__/hub-config-recovery.test.tsx
// Actual Hub callbacks + real storeReplayConfig. Hook state is stepped without a DOM; actual native interaction/rendering is separately mounted in Chromium.
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateCursor: 0, refCursor: 0, push: vi.fn() }))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState(initial: unknown) {
      const i = h.stateCursor++
      if (!(i in h.states)) h.states[i] = typeof initial === 'function' ? initial() : initial
      return [h.states[i], (next: unknown) => { h.states[i] = typeof next === 'function' ? next(h.states[i]) : next }]
    },
    useRef(initial: unknown) {
      const i = h.refCursor++
      return h.refs[i] ??= { current: initial }
    },
  }
})
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push }) }))

import { GamePoolPanel } from '@/components/hub/GamePoolPanel'
import { ModuleHero } from '@/components/hub/ModuleHero'
import { PAIRFLIP_LEVELS, STORAGE_KEYS } from '../constants'
import { PairFlipHub } from '../PairFlipHub'
import { PairFlipLevelSelector } from '../PairFlipLevelSelector'
import { PairFlipModeSelector } from '../PairFlipModeSelector'
import type { PairFlipLevel } from '../types'

type Element = ReactElement<Record<string, unknown>>
const pool = Array.from({ length: 10 }, (_, i) => ({ en: `word-${i}`, ko: `뜻 ${i}` }))
const oldRaw = JSON.stringify({ level: 'easy', mode: 'word_meaning' })
type Failure = 'ok' | 'setThrow' | 'noOp' | 'getThrow' | 'mismatch'

function tree(value: ReactNode): Element[] {
  return Children.toArray(value).flatMap(node => isValidElement<Record<string, unknown>>(node) ? [node, ...tree(node.props.children as ReactNode)] : [])
}
function one(root: ReactNode, predicate: (element: Element) => boolean): Element {
  const found = tree(root).filter(predicate)
  expect(found).toHaveLength(1)
  return found[0]
}
function render(props: Partial<Parameters<typeof PairFlipHub>[0]> = {}) {
  h.stateCursor = 0; h.refCursor = 0
  return PairFlipHub({ poolWords: pool, ownedTotal: 20, ...props })
}
function selectLevel(level: PairFlipLevel) {
  const select = one(render(), element => element.type === PairFlipLevelSelector)
  ;(select.props.onChange as (level: PairFlipLevel) => void)(level)
}
function start(root = render()) {
  const button = one(root, element => element.type === 'button' && element.props['aria-label'] === '게임 시작')
  ;(button.props.onClick as () => void)()
}
function storage(initial: Failure = 'ok') {
  let failure = initial
  const values = new Map<string, string>([[STORAGE_KEYS.config, oldRaw]])
  const store = {
    setItem: vi.fn((key: string, value: string) => {
      if (failure === 'setThrow') throw new Error('quota')
      if (failure !== 'noOp') values.set(key, value)
    }),
    getItem: vi.fn((key: string) => {
      if (failure === 'getThrow') throw new Error('read unavailable')
      return failure === 'mismatch' ? oldRaw : values.get(key) ?? null
    }),
    removeItem: vi.fn(),
  }
  vi.stubGlobal('window', { sessionStorage: store })
  return { store, values, recover: () => { failure = 'ok' } }
}

beforeEach(() => { h.states = []; h.refs = []; h.stateCursor = 0; h.refCursor = 0; h.push.mockReset() })
afterEach(() => { vi.unstubAllGlobals() })

describe('PairFlipHub verified current configuration', () => {
  it.each<Failure>(['setThrow', 'noOp', 'getThrow', 'mismatch'])('%s keeps current Hard and mode without navigation, then deliberate retry stores exactly that config once', failure => {
    const s = storage(failure)
    selectLevel('hard')
    expect(() => start()).not.toThrow()
    expect(h.push).not.toHaveBeenCalled()
    expect(h.states.slice(0, 2)).toEqual(['hard', 'word_meaning'])
    const status = one(render(), element => element.props.role === 'status')
    expect(String(status.props.children)).toContain('시작하지 않았어요')
    expect(String(status.props.children)).toContain('유지했어요')
    expect(s.store.removeItem).not.toHaveBeenCalled()
    if (failure === 'setThrow' || failure === 'noOp') expect(s.values.get(STORAGE_KEYS.config)).toBe(oldRaw)
    const callsBeforeRecovery = s.store.setItem.mock.calls.length
    render()
    expect(s.store.setItem).toHaveBeenCalledTimes(callsBeforeRecovery)
    s.recover()
    start()
    expect(JSON.parse(s.values.get(STORAGE_KEYS.config)!)).toEqual({ level: 'hard', mode: 'word_meaning' })
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/pairflip/play')
    expect(tree(render()).some(element => element.props.role === 'status')).toBe(false)
    expect(s.store.removeItem).not.toHaveBeenCalled()
  })

  it('throwing sessionStorage getter is caught; the selected values survive until a deliberate successful retry', () => {
    vi.stubGlobal('window', Object.defineProperty({}, 'sessionStorage', { get() { throw new Error('blocked') } }))
    selectLevel('hard')
    expect(() => start()).not.toThrow()
    expect(h.push).not.toHaveBeenCalled()
    expect(h.states).toEqual(['hard', 'word_meaning', true])
    const s = storage()
    start()
    expect(JSON.parse(s.values.get(STORAGE_KEYS.config)!)).toEqual({ level: 'hard', mode: 'word_meaning' })
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/pairflip/play')
  })

  it.each(PAIRFLIP_LEVELS.map(level => level.id))('first successful %s start retains existing route and the exact supported config', level => {
    const s = storage()
    selectLevel(level)
    start()
    expect(JSON.parse(s.values.get(STORAGE_KEYS.config)!)).toEqual({ level, mode: 'word_meaning' })
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/pairflip/play')
    expect(s.store.setItem).toHaveBeenCalledTimes(1)
    expect(s.store.setItem).toHaveBeenCalledWith(STORAGE_KEYS.config, JSON.stringify({ level, mode: 'word_meaning' }))
  })

  it('repeated activation of the same successful start cannot queue another navigation or save', () => {
    const s = storage()
    selectLevel('hard')
    const buttonRender = render()
    start(buttonRender); start(buttonRender); start(render())
    expect(h.push).toHaveBeenCalledTimes(1)
    expect(h.push).toHaveBeenCalledWith('/pairflip/play')
    expect(s.store.setItem).toHaveBeenCalledTimes(1)
    expect(s.store.getItem).toHaveBeenCalledTimes(1)
  })

  it('a deliberate supported selection change clears old failure without saving or navigating', () => {
    const s = storage('noOp')
    selectLevel('hard'); start()
    expect(h.states[2]).toBe(true)
    selectLevel('expert')
    expect(h.states).toEqual(['expert', 'word_meaning', false])
    expect(s.store.setItem).toHaveBeenCalledTimes(1)
    expect(h.push).not.toHaveBeenCalled()
  })

  it('definition mode remains disabled and its own guarded callback cannot change the current supported mode', () => {
    const s = storage()
    const mode = one(render(), element => element.type === PairFlipModeSelector)
    const output = PairFlipModeSelector(mode.props as unknown as Parameters<typeof PairFlipModeSelector>[0])
    const disabled = one(output, element => element.type === 'button' && String(element.props['aria-label']).includes('영영 정의'))
    expect(disabled.props.disabled).toBe(true)
    ;(disabled.props.onClick as () => void)()
    expect(h.states[1]).toBe('word_meaning')
    expect(s.store.setItem).not.toHaveBeenCalled()
    expect(h.push).not.toHaveBeenCalled()
  })

  it('cold/minimum-pool guidance remains the same and no new Hub pool gate is introduced', () => {
    storage()
    const root = render({ poolWords: pool.slice(0, 3), ownedTotal: 3 })
    const panel = one(root, element => element.type === GamePoolPanel)
    expect(panel.props.minWords).toBe(4)
    expect(panel.props.words).toHaveLength(3)
    const hero = one(root, element => element.type === ModuleHero)
    expect(String(hero.props.note)).toContain('첫 게임')
    expect(one(root, element => element.type === 'button' && element.props['aria-label'] === '게임 시작').props.disabled).toBeUndefined()
    expect(h.push).not.toHaveBeenCalled()
  })
})
