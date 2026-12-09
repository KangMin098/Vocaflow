// apps/web/src/components/kids/__tests__/play-sfx.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SFX, setSfxEnabled, sfx, sfxEnabled } from '@/lib/play-content/sfx'
import { giftWord } from '@/lib/play-content/gift'
import { runMoment } from '@/lib/play-content/run-moment'
import { cheerOf } from '../PlayCombo'
import { sfxForAdded, sfxForState } from '../PlaySfx'
import { PlayGhostRun } from '../PlayGhostRun'

const el = (html: string) => { const host = document.createElement('div'); host.innerHTML = html; return host.firstElementChild! }

describe('play sound effects', () => {
  beforeEach(() => localStorage.clear())
  it('every effect is short and quiet', () => {
    for (const notes of Object.values(SFX)) for (const note of notes) {
      expect(note.at + note.d).toBeLessThanOrEqual(0.7)
      expect(note.g ?? 0.07).toBeLessThanOrEqual(0.1)
    }
  })
  it('guardian can turn effects off on this device; no audio device is silent', () => {
    expect(sfxEnabled()).toBe(true)
    expect(setSfxEnabled(false)).toBe(true)
    expect(sfxEnabled()).toBe(false)
    expect(() => sfx('correct')).not.toThrow()
  })
  it('maps new celebrations to one sound, biggest first', () => {
    expect(sfxForAdded(el('<div><span class="play-burst"></span><span class="play-ghost-crown"></span></div>'))).toBe('best')
    expect(sfxForAdded(el('<span class="play-run-moment" data-moment="near"></span>'))).toBe('half')
    expect(sfxForAdded(el('<div class="play-combo" data-level="hot"><span class="play-combo-cheer"></span></div>'))).toBe('combo-hot')
    expect(sfxForAdded(el('<p>plain</p>'))).toBeNull()
  })
  it('maps play state changes to answer sounds', () => {
    expect(sfxForState(el('<div class="kids-activity-board" data-state="solved"></div>'), 'data-state')).toBe('correct')
    expect(sfxForState(el('<i data-state="done"></i>'), 'data-state')).toBeNull()
    expect(sfxForState(el('<button data-choice-state="out"></button>'), 'data-choice-state')).toBe('retry')
    expect(sfxForState(el('<button data-choice-state="hint"></button>'), 'data-choice-state')).toBe('hint')
  })
})

describe('fresh content', () => {
  it('cheers rotate within each level', () => {
    expect(cheerOf(2)).toBeNull()
    expect(cheerOf(3)).toBe('잘한다!')
    expect(cheerOf(4)).toBe('멋져!')
    expect(cheerOf(6)).toBe('불꽃 같아!')
    expect(cheerOf(9)).toBe('전설이다!')
  })
  it('long runs add an almost-there cheer', () => {
    expect(runMoment(4, 6)?.id).toBe('near')
    expect(runMoment(2, 4)?.id).toBe('half')
  })
  it('gift word is a reviewed picture word and changes by round', () => {
    const first = giftWord('m', 0)!, second = giftWord('m', 1)!
    expect(first.picture && first.audio).toBeTruthy()
    expect(giftWord('m', 0)).toBe(first)
    expect(second.word).not.toBe(first.word)
  })
})

describe('gift box', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  it('opens into a picture word card and plays its sound; zero run has no gift', () => {
    const play = vi.fn()
    act(() => root.render(<PlayGhostRun mode="g" run={{ got: 2, total: 4 }} done="끝" play={play} />))
    act(() => host.querySelector<HTMLButtonElement>('.play-gift-box')!.click())
    expect(host.querySelector('.play-gift-card')).not.toBeNull()
    expect(play).toHaveBeenCalledTimes(1)
    act(() => root.unmount()); root = createRoot(host)
    act(() => root.render(<PlayGhostRun mode="z" run={{ got: 0, total: 4 }} done="끝" />))
    expect(host.querySelector('.play-gift-box')).toBeNull()
  })
})

describe('pop moments', () => {
  it('tap spark is decorative, six dots, and skipped with reduced motion', async () => {
    const { spark } = await import('../PlaySfx')
    const host = document.createElement('div'); document.body.append(host)
    const burst = spark(host, 10, 20)!
    expect(burst.getAttribute('aria-hidden')).toBe('true')
    expect(burst.querySelectorAll('i')).toHaveLength(6)
    document.documentElement.dataset.reducedMotion = 'on'
    expect(spark(host, 10, 20)).toBeNull()
    delete document.documentElement.dataset.reducedMotion
    host.remove()
  })
  it('perfect run gets a stamp; stars count up from zero', () => {
    vi.useFakeTimers()
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
    act(() => root.render(<PlayGhostRun mode="p" run={{ got: 3, total: 3 }} done="끝" />))
    expect(host.querySelector('.play-ghost-perfect')).not.toBeNull()
    expect(host.querySelector('.play-ghost-num')!.textContent).toBe('0/3')
    act(() => { vi.advanceTimersByTime(2000) })
    expect(host.querySelector('.play-ghost-num')!.textContent).toBe('3/3')
    act(() => root.unmount()); host.remove(); vi.useRealTimers()
  })
  it('opening the playground menu plays the open sound', () => {
    expect(sfxForAdded(el('<div class="play-game-menu"></div>'))).toBe('open')
  })
})
