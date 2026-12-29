// apps/web/src/components/kids/__tests__/play-chant-library.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { PlayChantLibrary } from '../PlayChantLibrary'
import type { PlayChantUnit } from '@/lib/play-content/chants'
import type { KidsWord } from '../contracts'
const track = vi.hoisted(() => vi.fn())
vi.mock('@/lib/analytics/client', () => ({ track }))
const words = ['sun','moon','star','box'].map(word => ({ word, ko: word, kind: 'shape', value: word, audio: `/kids/media/${word}.wav` })) as KidsWord[]
const units: PlayChantUnit[] = Array.from({ length: 8 }, (_, index) => ({ id: `unit-${index}`, title: `unit-${index}`, groups: [words.slice(0,2), words.slice(2)] }))
const play = vi.fn(), stop = vi.fn()
let host: HTMLDivElement, root: Root
beforeEach(() => { vi.clearAllMocks(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(() => { act(() => root.unmount()); host.remove() })
function render(list = units, current = 'unit-7') { act(() => root.render(<PlayChantLibrary units={list} currentUnitId={current} play={play} stop={stop} />)) }
function button(label: string) { const value = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(button => button.getAttribute('aria-label') === label); if (!value) throw new Error(`Missing ${label}`); return value }
function click(label: string) { act(() => button(label).click()) }
describe('unit chant shelf and exposure playback', () => {
  it('opens the current unit without autoplay and returns to its shelf page', () => {
    render(); expect(play).not.toHaveBeenCalled(); expect(button('sun 듣기')).toBeTruthy()
    click('Pick another chant'); expect(host.querySelectorAll('.play-chant-record')).toHaveLength(2)
    expect(button('Hear the unit-7 chant')).toBe(document.activeElement)
    click('Previous shelf'); expect(host.querySelectorAll('.play-chant-record')).toHaveLength(6)
  })
  it('resets visits and rhythm when switching groups and returns after all groups without a reward', async () => {
    render(); click('박자에 맞춰 다음 낱말 듣기'); expect(button('sun 듣기').dataset.visited).toBe('true')
    click('Next words'); expect(host.querySelectorAll('[data-visited=true]')).toHaveLength(0)
    expect(document.activeElement).toBe(button('박자에 맞춰 다음 낱말 듣기'))
    click('박자에 맞춰 다음 낱말 듣기'); expect(play).toHaveBeenLastCalledWith(words[2].audio)
    click('박자에 맞춰 다음 낱말 듣기'); await act(async () => button('Next activity').click())
    expect(host.querySelector('.play-chant-records')).toBeTruthy(); expect(stop).toHaveBeenCalled()
    expect(track).toHaveBeenLastCalledWith({ name: 'kids_action', props: { action: 'chant_select', activity: 'chant' } })
  })
  it('selects another unit and allows replay from an unvisited first group', () => {
    render(); click('Pick another chant'); click('Hear the unit-6 chant')
    expect(host.querySelectorAll('[data-visited=true]')).toHaveLength(0)
    click('박자에 맞춰 다음 낱말 듣기'); expect(play).toHaveBeenLastCalledWith(words[0].audio)
    expect(button('Previous words').disabled).toBe(true)
  })
  it('shows preparation for a withdrawn catalog and clamps the page after source shrink', () => {
    render(); click('Pick another chant'); render(units.slice(0,1))
    expect(host.querySelectorAll('.play-chant-record')).toHaveLength(1)
    stop.mockClear(); render([]); expect(stop).toHaveBeenCalledOnce(); expect(host.querySelector('[role=status]')).toBeTruthy(); expect(host.querySelector('.play-exposure-cards')).toBeNull()
  })
})
