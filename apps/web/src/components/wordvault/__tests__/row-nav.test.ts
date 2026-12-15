// apps/web/src/components/wordvault/__tests__/row-nav.test.ts
// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { rowNavDelta } from '@/components/wordvault/WordList'

const k = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods })

describe('rowNavDelta', () => {
  it('maps J/↓ forward and K/↑ back', () => {
    expect(rowNavDelta(k('j'))).toBe(1)
    expect(rowNavDelta(k('ArrowDown'))).toBe(1)
    expect(rowNavDelta(k('k'))).toBe(-1)
    expect(rowNavDelta(k('ArrowUp'))).toBe(-1)
  })
  it('leaves modified and other keys alone', () => {
    expect(rowNavDelta(k('k', { ctrlKey: true }))).toBeNull()
    expect(rowNavDelta(k('Enter'))).toBeNull()
  })
})
