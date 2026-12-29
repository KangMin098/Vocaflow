// apps/web/src/components/kids/papercut/motion/day/__tests__/unit-end-font.test.ts
// 유닛 마침 낱말 카드는 읽기 글꼴이 온 뒤에 선다(게시판 §82) — 글꼴이 늦으면 FONT_WAIT_MS 까지만 기다린다. 글꼴 묶음이 없으면 곧바로.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FONT_WAIT_MS, readFont } from '../UnitEndGate'

afterEach(() => { vi.useRealTimers() })

describe('readFont', () => {
  it('asks for the Andika 700 face used by the word card', async () => {
    const load = vi.fn(() => Promise.resolve([] as FontFace[]))
    await readFont({ load })
    expect(load).toHaveBeenCalledWith("700 78px 'Andika'", 'Aa')
  })
  it('stops waiting after FONT_WAIT_MS when the font never arrives', async () => {
    vi.useFakeTimers()
    let done = false
    const p = readFont({ load: () => new Promise<FontFace[]>(() => {}) }).then(() => { done = true })
    await vi.advanceTimersByTimeAsync(FONT_WAIT_MS - 1)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await p
    expect(done).toBe(true)
  })
  it('resolves at once without a font set and swallows a failed load', async () => {
    await expect(readFont(undefined)).resolves.toBeUndefined()
    await expect(readFont({ load: () => Promise.reject(new Error('x')) })).resolves.toBeUndefined()
  })
})
