// apps/web/src/lib/game/__tests__/keyboard-guard.test.ts
import { describe, expect, it } from 'vitest'

import { isGameKeyIgnorable, type GameKeyLike } from '../keyboard-guard'

const k = (over: Partial<GameKeyLike> = {}): GameKeyLike => ({ key: '1', ctrlKey: false, metaKey: false, altKey: false, repeat: false, isComposing: false, keyCode: 49, ...over })

describe('isGameKeyIgnorable (T-0480)', () => {
  it('plain digits, Enter, Space, letters pass', () => {
    for (const key of ['1', '5', '9', '0', 'Enter', ' ', 'q', 'r', 'Backspace', 'ArrowLeft']) expect(isGameKeyIgnorable(k({ key }))).toBe(false)
  })
  it('Shift is allowed (Shift+Enter is a game input)', () => {
    expect(isGameKeyIgnorable(k({ key: 'Enter', shiftKey: true } as Partial<GameKeyLike>))).toBe(false)
  })
  it('Ctrl / Meta / Alt combos are ignored', () => {
    expect(isGameKeyIgnorable(k({ ctrlKey: true }))).toBe(true)
    expect(isGameKeyIgnorable(k({ metaKey: true }))).toBe(true)
    expect(isGameKeyIgnorable(k({ altKey: true }))).toBe(true)
    expect(isGameKeyIgnorable(k({ key: 'Enter', ctrlKey: true }))).toBe(true)
  })
  it('IME composition is ignored', () => {
    expect(isGameKeyIgnorable(k({ key: 'Enter', isComposing: true }))).toBe(true)
    expect(isGameKeyIgnorable(k({ key: 'Process', keyCode: 229 }))).toBe(true)
  })
  it('auto-repeat is ignored except arrows', () => {
    expect(isGameKeyIgnorable(k({ repeat: true }))).toBe(true)
    expect(isGameKeyIgnorable(k({ key: 'Enter', repeat: true }))).toBe(true)
    expect(isGameKeyIgnorable(k({ key: 'ArrowRight', repeat: true }))).toBe(false)
  })
  it('missing optional fields behave as false', () => {
    expect(isGameKeyIgnorable({ key: '1', ctrlKey: false, metaKey: false, altKey: false, repeat: false })).toBe(false)
  })
})
