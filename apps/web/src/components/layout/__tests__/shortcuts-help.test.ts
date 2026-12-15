// apps/web/src/components/layout/__tests__/shortcuts-help.test.ts
// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { isHelpKey, SHORTCUT_GROUPS } from '@/components/layout/ShortcutsHelp'

const k = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods })
const el = (hit: boolean) => ({ closest: () => (hit ? {} : null) }) as unknown as EventTarget

describe('isHelpKey', () => {
  it('opens on a plain ?', () => expect(isHelpKey(k('?'), el(false))).toBe(true))
  it('ignores ? while typing', () => expect(isHelpKey(k('?'), el(true))).toBe(false))
  it('ignores modifiers and other keys', () => {
    expect(isHelpKey(k('?', { ctrlKey: true }), el(false))).toBe(false)
    expect(isHelpKey(k('/'), el(false))).toBe(false)
  })
})

describe('SHORTCUT_GROUPS', () => {
  it('lists the flashcard 1–4 ratings in order', () => {
    const fc = SHORTCUT_GROUPS.find((g) => g.title === '낱말카드')!
    expect(fc.items.filter((i) => /^[1-4]$/.test(i.keys[0])).map((i) => i.keys[0])).toEqual(['1', '2', '3', '4'])
  })
})
