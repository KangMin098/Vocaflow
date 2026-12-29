// apps/web/src/components/kids/papercut/motion/world/__tests__/book-art.test.ts
import { describe, expect, it } from 'vitest'
import { habits } from '../habits'
import { BUDDY_ORDER, moveArt } from '../../rig/sheet-buddy'
import { extras } from '../../rig/moves/extras'

describe('friend illustrations', () => {
  it('registers one book pose per friend and a second ending for Tug', () => {
    expect(new Set(BUDDY_ORDER.map(n => habits[n].picture)).size).toBe(30)
    for (const n of BUDDY_ORDER) expect(extras[habits[n].picture]).toBeTruthy()
    expect(extras['headstand-sleep']).toBeTruthy()
  })
  it('binds nine movement cells to both appearances of every friend', () => {
    for (const n of BUDDY_ORDER) for (const form of ['a', 'b'] as const) {
      const art = moveArt(n, form)
      expect(art?.sheet).toBeTruthy()
      expect(art?.frames.length).toBe(9)
    }
  })
})
