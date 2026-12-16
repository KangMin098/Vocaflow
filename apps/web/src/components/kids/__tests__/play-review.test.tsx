// apps/web/src/components/kids/__tests__/play-review.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), track: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh }) }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt, className }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '', className }) }))

import { PlayReview, reviewActivity } from '../PlayReview'
import type { KidsWord } from '../contracts'

const word = (w: string, ko: string) => ({ word: w, ko, audio: `/kids/media/curriculum/${w}.wav` }) as unknown as KidsWord
const sun = word('sun', '해'), moon = word('moon', '달'), star = word('star', '별'), rain = word('rain', '비')
let root: Root, host: HTMLDivElement
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); vi.clearAllMocks() })
afterEach(() => { act(() => root.unmount()); host.remove() })
const click = async (label: string) => { await act(async () => { host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click() }) }

describe('reviewActivity', () => {
  it('asks for the due word among two other met words, in a stable order', () => {
    const a = reviewActivity(sun, [sun, moon, star, rain])
    expect(a.kind).toBe('listen')
    const choices = (a as { choices: { word: string }[] }).choices.map(c => c.word)
    expect(choices).toHaveLength(3)
    expect(choices).toContain('sun')
    expect(reviewActivity(sun, [sun, moon, star, rain])).toEqual(a)
  })
  it('sizes the choices to the memory strength', () => {
    const n = (count: 2 | 3 | 4) => (reviewActivity(sun, [sun, moon, star, rain], count) as { choices: unknown[] }).choices.length
    expect([n(2), n(3), n(4)]).toEqual([2, 3, 4])
  })
})

describe('PlayReview', () => {
  it('hides itself without due words or enough pictures', async () => {
    await act(async () => root.render(<PlayReview due={[]} pool={[sun, moon, star]} play={vi.fn()} stop={vi.fn()} onSubmit={vi.fn()} />))
    expect(host.innerHTML).toBe('')
    await act(async () => root.render(<PlayReview due={[sun]} pool={[sun, moon]} play={vi.fn()} stop={vi.fn()} onSubmit={vi.fn()} />))
    expect(host.innerHTML).toBe('')
  })
  it('sends only the first choice to the server, then refreshes', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ correct: false })
    await act(async () => root.render(<PlayReview due={[sun]} pool={[sun, moon, star]} play={vi.fn()} stop={vi.fn()} onSubmit={onSubmit} />))
    await click('해 다시 만나기')
    const wrong = (reviewActivity(sun, [sun, moon, star]) as { choices: { word: string; ko: string }[] }).choices.find(c => c.word !== 'sun')!
    await click(wrong.ko)
    await click('해')
    const next = host.querySelector<HTMLButtonElement>('.kids-next')
    expect(next).not.toBeNull()
    await act(async () => { next!.click() })
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledWith('sun', wrong.word)
    expect(mocks.refresh).toHaveBeenCalledOnce()
  })
})

describe('PlayReview — 장면으로 다시 만나기(S5)', () => {
  it('그림 낱말이 없어도 장면 낱말을 보이고, 고른 자리만 보낸다(정답은 화면에 없다)', async () => {
    const onSubmit = vi.fn(async () => ({ correct: true })), play = vi.fn()
    const scenes = [{ word: 'only', bookId: 'b1', sound: '/s/only.wav', images: ['/p1.webp', '/p2.webp'] as [string, string] }]
    await act(async () => root.render(<PlayReview due={[]} pool={[]} scenes={scenes} play={play} stop={vi.fn()} onSubmit={onSubmit} />))
    expect(JSON.stringify(scenes)).not.toMatch(/answer/)
    await click('only — 장면으로 다시 만나기')
    expect(play).toHaveBeenCalledWith('/s/only.wav')
    await click('장면 2')
    expect(onSubmit).toHaveBeenCalledWith('only', 'only', 1)
    expect(mocks.refresh).toHaveBeenCalled()
  })
})
