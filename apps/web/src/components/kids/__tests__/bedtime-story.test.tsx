// apps/web/src/components/kids/__tests__/bedtime-story.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line @next/next/no-img-element -- 테스트용 next/image 대체
vi.mock('next/image', () => ({ default: (props: { alt: string; src: string }) => <img alt={props.alt} src={props.src} /> }))
import { bedtimeStep, PlayBedtimeStory } from '../PlayBedtimeStory'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const book = { id: 'b', kind: 'book', instruction: '', instructionAudio: '', pages: [1, 2].map(n => ({ image: `/p${n}.webp`, imageAlt: `쪽 ${n}`, audio: `/p${n}.wav`, words: [] })) } as never

describe('잠자리 이야기', () => {
  it('advances when a page sound ends, stops when another sound interrupts', () => {
    const s0 = { page: 0, started: false, done: false, stopped: false }
    expect(bedtimeStep(s0, '/p1.wav', null, 2)).toBe(s0)
    const s1 = bedtimeStep(s0, '/p1.wav', '/p1.wav', 2)
    expect(bedtimeStep(s1, '/p1.wav', null, 2)).toEqual({ page: 1, started: false, done: false, stopped: false })
    expect(bedtimeStep(s1, '/p1.wav', '/other.wav', 2).stopped).toBe(true)
    expect(bedtimeStep({ page: 1, started: true, done: false, stopped: false }, '/p2.wav', null, 2).done).toBe(true)
  })
  it('reads the whole book by itself and ends with good night', async () => {
    const play = vi.fn()
    const render = (playing: string | null) => act(async () => root.render(<PlayBedtimeStory activity={book} play={play} stop={vi.fn()} playingAudio={playing} onClose={vi.fn()} />))
    await render(null)
    expect(play).toHaveBeenLastCalledWith('/p1.wav')
    await render('/p1.wav'); await render(null)
    expect(play).toHaveBeenLastCalledWith('/p2.wav')
    expect(host.textContent).toContain('Page 2 / 2')
    await render('/p2.wav'); await render(null)
    expect(host.textContent).toContain('The end! Good night.')
    expect(play).toHaveBeenCalledTimes(2)
  })
})
