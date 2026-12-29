// apps/web/src/components/kids/papercut/__tests__/paper-frame.test.tsx
// @vitest-environment happy-dom
// 활동 틀의 작은 물건들 — 종이 화면 안에서는 선 아이콘 0 · 보이는 한글 0, 누름 의미(aria·busy·pressed·길게 누르기)는 옛 것 그대로.
import React, { act } from 'react'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PapercutRoot } from '../PapercutRoot'
import { activityArtOf } from '../PaperFrame'
import { ActivityInvitation } from '../../ActivityInvitation'
import { ListenSlowToggle } from '../../ListenSlowToggle'
import { KidsHoldExit } from '../../KidsJourney'
import { Next } from '../../activities/Next'
import { KidsCompletionRoute } from '../../KidsApp'
import { PLAY_ART_KEY } from '@/lib/play-device/art-mode'
import type { KidsActivity, KidsWord } from '../../contracts'

const mocks = vi.hoisted(() => ({ sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('@/lib/play-content/sfx', async importOriginal => ({ ...(await importOriginal<object>()), sfx: mocks.sfx, sfxStep: mocks.sfxStep }))
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => React.createElement('img', { src, alt }) }))

const audio = '/kids/media/test/sun.wav'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const base = { id: 'frame-test', instruction: '들어요', instructionAudio: audio }
const listen: KidsActivity = { ...base, kind: 'listen', target: sun, choices: [sun] }
const trace: KidsActivity = { ...base, kind: 'trace', letter: 'S', letterAudio: audio }
const repeat: KidsActivity = { ...base, kind: 'repeat', target: sun }

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); window.localStorage.clear() })

const paper = (node: React.ReactNode) => act(() => root.render(<PapercutRoot screen="activity">{node}</PapercutRoot>))
/** 화면에 보이는 글 — 화면 읽기 전용(sr)과 aria 속성은 보이지 않으므로 뺀다. */
function visibleText(): string {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('.pc-sr, .kids-sr, title').forEach(el => el.remove())
  return clone.textContent ?? ''
}
function expectPaperClean() {
  expect(host.querySelector('svg.lucide')).toBeNull()
  expect(visibleText()).not.toMatch(/[가-힣]/)
  expect(host.querySelector('.kids-button')).toBeNull()
}
const button = (name: string) => {
  const found = [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`Missing button ${name}`)
  return found
}

describe('papercut course frame pieces', () => {
  it('maps each activity to its object (listen=horn bird, speak=megaphone, write=crayon, read=book)', () => {
    expect(activityArtOf('listen').name).toBe('HornBird')
    expect(activityArtOf('repeat').name).toBe('Megaphone')
    expect(activityArtOf('trace').name).toBe('Crayon')
    expect(activityArtOf('book').name).toBe('OpenBook')
  })

  it('invitation: the activity object on a glinting pebble, same start/busy meaning', () => {
    const onStart = vi.fn()
    paper(<ActivityInvitation activity={listen} busy={false} onStart={onStart} />)
    expectPaperClean()
    const start = button('안내 듣고 활동 시작')
    expect(host.querySelectorAll('button')).toHaveLength(1)
    expect(start.querySelector('[data-papercut-art="HornBird"]')).not.toBeNull()
    expect(start.querySelector('[data-cut="pebble"]')).not.toBeNull()
    // 16차 표 11: 단추 상자는 움직이지 않는다 — 서기·반짝임은 바깥 자리에, 숨쉬기는 안 그림에
    const slot = start.parentElement!
    expect(slot.classList.contains('pc-invite-start-slot')).toBe(true)
    expect(slot.classList.contains('pc-glint')).toBe(true)
    expect(slot.classList.contains('pc-stand')).toBe(true)
    expect(start.className).not.toMatch(/pc-(stand|glint|breathe|wobble)/)
    expect(start.querySelector('.pc-breathe')).not.toBeNull()
    expect(host.textContent).not.toContain('해')
    act(() => { start.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(onStart).toHaveBeenCalledTimes(1)

    // 누르면 흔들리는 것도 바깥 자리 — 단추 상자는 그대로
    expect(slot.classList.contains('pc-wobble')).toBe(true)
    expect(start.classList.contains('pc-wobble')).toBe(false)

    paper(<ActivityInvitation activity={repeat} busy onStart={onStart} />)
    expectPaperClean()
    expect(button('안내 듣고 활동 시작').parentElement!.classList.contains('pc-glint')).toBe(false)
    expect(button('안내 듣고 활동 시작').disabled).toBe(true)
    expect(button('안내 듣고 활동 시작').getAttribute('aria-busy')).toBe('true')
    expect(host.querySelector('[data-papercut-art="Megaphone"]')).not.toBeNull()

    paper(<ActivityInvitation activity={trace} busy={false} onStart={onStart} />)
    expectPaperClean()
    expect(host.querySelector('.pc-invite-letter')?.textContent).toBe('S')
  })

  it('start button under reduced motion: the slot only fades, the glint and breathing stop (media query and the app attribute)', () => {
    const frame = readFileSync(path.join(__dirname, '..', 'paper-frame.css'), 'utf8')
    const base = readFileSync(path.join(__dirname, '..', 'play-papercut.css'), 'utf8')
    // 단추 상자 자체에는 움직임이 없다
    expect(frame).toMatch(/\.pc-root \.pc-invite-start \{ animation: none; \}/)
    // 미디어 질의: 서기 = 페이드, 반짝임·숨쉬기 = 멈춤
    const media = base.slice(base.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(media).toMatch(/\.pc-root \.pc-stand[^{]*\{ animation: pc-fade/)
    expect(media).toMatch(/\.pc-root \.pc-glint::after \{ animation: none/)
    expect(media).toMatch(/\.pc-root \.pc-breathe \{ animation: none/)
    // 앱이 html 에 다는 data-reduced-motion(on) 에서도 같게
    expect(frame).toMatch(/html:is\(\[data-reduced-motion='on'\], \[data-reduced-motion='true'\]\) \.pc-root \.pc-invite-start-slot \{ animation: pc-fade/)
    expect(frame).toMatch(/html:is\(\[data-reduced-motion='on'\], \[data-reduced-motion='true'\]\) \.pc-root \.pc-invite \.pc-breathe \{ animation: none/)
    expect(frame).toMatch(/html:is\(\[data-reduced-motion='on'\], \[data-reduced-motion='true'\]\) \.pc-root \.pc-invite \.pc-glint::after \{ animation: none/)
  })

  it('slow toggle: a paper snail, ≥64px class, aria-pressed flips', () => {
    paper(<ListenSlowToggle />)
    expectPaperClean()
    const off = button('천천히 듣기 켜기')
    expect(off.classList.contains('pc-touch')).toBe(true)
    expect(off.getAttribute('aria-pressed')).toBe('false')
    expect(off.querySelector('[data-papercut-art="PaperSnail"]')).not.toBeNull()
    act(() => { off.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(button('천천히 듣기 끄기').getAttribute('aria-pressed')).toBe('true')
  })

  it('hold exit: Pip’s house, no visible words, Enter still opens the confirm', () => {
    const onOpen = vi.fn()
    paper(<KidsHoldExit onOpen={onOpen} />)
    expectPaperClean()
    const exit = button('Leave the course')
    expect(exit.querySelector('[data-papercut-art="PipHouse"]')).not.toBeNull()
    expect(exit.getAttribute('aria-describedby')).toBeTruthy()
    act(() => { exit.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('hold exit: holding Space for 800ms opens the confirm', () => {
    vi.useFakeTimers()
    try {
      const onOpen = vi.fn()
      paper(<KidsHoldExit onOpen={onOpen} />)
      const exit = button('Leave the course')
      act(() => { exit.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })) })
      expect(exit.dataset.holding).toBe('true')
      act(() => { vi.advanceTimersByTime(800) })
      expect(onOpen).toHaveBeenCalledTimes(1)
    } finally { vi.useRealTimers() }
  })

  it('next: a footprint (never a line icon), sends once while saving', async () => {
    let release: () => void = () => {}
    const onClick = vi.fn(() => new Promise<void>(resolve => { release = resolve }))
    paper(<Next onClick={onClick} />)
    expectPaperClean()
    const next = button('Next activity')
    expect(next.querySelector('[data-papercut-art="Footprint"]')).not.toBeNull()
    await act(async () => { next.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(next.getAttribute('aria-busy')).toBe('true')
    expectPaperClean()
    await act(async () => { next.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(onClick).toHaveBeenCalledTimes(1)
    await act(async () => { release() })
    expect(next.getAttribute('aria-busy')).toBe('false')
  })

  it('classic stays unchanged outside the papercut root', () => {
    act(() => root.render(<><ListenSlowToggle /><Next onClick={() => {}} /><KidsHoldExit onOpen={() => {}} /></>))
    expect(host.querySelectorAll('svg.lucide')).toHaveLength(3)
    expect(host.querySelector('.kids-hold-exit')?.textContent).toContain('Hold')
    expect(host.querySelector('.pc-frame-slow, .pc-frame-next, .pc-frame-exit')).toBeNull()
  })

  it('completion fallback: Pip and a house link home when papercut is on, classic otherwise', async () => {
    window.localStorage.setItem(PLAY_ART_KEY, 'papercut')
    await act(async () => root.render(<KidsCompletionRoute course={null} />))
    expect(host.querySelector('[data-papercut-screen="complete"]')).not.toBeNull()
    expectPaperClean()
    const home = host.querySelector<HTMLAnchorElement>('a[aria-label="섬으로 돌아가기"]')
    expect(home?.querySelector('[data-papercut-art="PipHouse"]')).not.toBeNull()
    expect(host.querySelector('[data-papercut-art="PipFigure"]')).not.toBeNull()

    window.localStorage.setItem(PLAY_ART_KEY, 'classic')
    await act(async () => root.unmount())
    root = createRoot(host)
    await act(async () => root.render(<KidsCompletionRoute course={null} />))
    expect(host.querySelector('[data-papercut-screen]')).toBeNull()
    expect(host.querySelector('.kids-complete svg.lucide')).not.toBeNull()
  })
})
