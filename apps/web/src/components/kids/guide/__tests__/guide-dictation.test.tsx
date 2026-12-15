// apps/web/src/components/kids/guide/__tests__/guide-dictation.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GuideDictation } from '../GuideDictation'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement | null = null
let root: Root | null = null
afterEach(() => { act(() => root?.unmount()); host?.remove(); host = null; root = null })
const pages = [{ text: 'The loom goes clack clack.', audio: 'b.mp3' }, { text: 'Big red machines make cloth.', audio: 'c.mp3' }]
const btn = (text: RegExp) => [...host!.querySelectorAll('button')].find(b => text.test(b.textContent ?? '') || text.test(b.getAttribute('aria-label') ?? ''))!

describe('GuideDictation', () => {
  it('plays once, counts replays, sends tile answers and shows the heard sentence without blame', async () => {
    const play = vi.fn()
    const onAnswer = vi.fn(async () => ({ correct: false }))
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
    await act(async () => root!.render(<GuideDictation pages={pages} page={0} seed="s" play={play} onAnswer={onAnswer} onDone={vi.fn()} />))
    expect(host.querySelector('input,textarea')).toBeNull()
    await act(async () => btn(/듣고 빈칸 채우기/).click())
    expect(play).toHaveBeenCalledTimes(1)
    await act(async () => btn(/다시 듣기/).click())
    await act(async () => btn(/다시 듣기/).click())
    const tile = host.querySelector<HTMLButtonElement>('.guide-dictation-tile')!
    await act(async () => tile.click())
    expect(onAnswer).toHaveBeenCalledWith('fill-blank', [tile.textContent], 2)
    expect(host.textContent).toContain('The loom goes clack clack.')
    expect(host.textContent).not.toMatch(/틀렸|오답|✗/)
  })
  it('can be skipped', async () => {
    const onDone = vi.fn()
    host = document.createElement('div'); document.body.append(host); root = createRoot(host)
    await act(async () => root!.render(<GuideDictation pages={pages} page={0} seed="s" play={vi.fn()} onAnswer={vi.fn()} onDone={onDone} />))
    await act(async () => btn(/그냥 갈래/).click())
    expect(onDone).toHaveBeenCalled()
  })
})
