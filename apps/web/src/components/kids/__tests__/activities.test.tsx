// apps/web/src/components/kids/__tests__/activities.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KidsActivityView } from '../Activities'
import type { KidsActivity, KidsWord } from '../contracts'

const audio = '/kids/media/test/audio.mp3'
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio }
const moon: KidsWord = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio }
const base = { id: 'test', instruction: '들어요', instructionAudio: audio }
let root: Root | null = null
const host = document.createElement('div')
document.body.append(host)
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
function render(node: React.ReactNode) { root = createRoot(host); act(() => root?.render(node)) }
afterEach(() => { act(() => root?.unmount()); root = null; host.innerHTML = '' })
const screen = {
  queryByRole(role: string, options?: { name: string }) { return role === 'textbox' ? host.querySelector<HTMLInputElement>('input') : role === 'application' ? host.querySelector('[role="application"]') : Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(button => button.getAttribute('aria-label') === options?.name) ?? null },
  getByRole(role: string, options?: { name: string }) { const element = screen.queryByRole(role, options); if (!element) throw new Error(`Missing ${role} ${options?.name}`); return element },
}
const fireEvent = {
  click(element: Element) { act(() => element.dispatchEvent(new MouseEvent('click', { bubbles: true }))) },
  keyDown(element: Element, key: string) { act(() => element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))) },
}

describe('Kids activity evidence', () => {
  it('preserves the first incorrect answer after retries and provides a visible hint', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'listen', target: sun, choices: [sun, moon] }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '달' }))
    fireEvent.click(screen.getByRole('button', { name: '달' }))
    expect(screen.getByRole('button', { name: '해' }).className).toContain('kids-hint')
    fireEvent.click(screen.getByRole('button', { name: '해' }))
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'listen', firstCorrect: false, assisted: true })
  })
  it('supports keyboard tracing without treating input as mastery', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'trace', letter: 'S', letterAudio: audio }} play={vi.fn()} onComplete={complete} />)
    expect(screen.queryByRole('button', { name: '다음 활동' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    fireEvent.keyDown(screen.getByRole('application'), 'ArrowUp')
    expect(host.querySelector('.kids-trace-pad path')?.getAttribute('d')).toBe('M200,150 L200,140')
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'trace', firstCorrect: null, assisted: false })
  })
  it('allows repeating aloud without microphone permission or pronunciation scores', () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={{ ...base, kind: 'repeat', target: sun }} play={vi.fn()} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: '녹음 없이 소리 내어 말했어요' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'repeat', firstCorrect: null, assisted: false })
  })
  it('reads individual book words and records only exposure', () => {
    const complete = vi.fn(), play = vi.fn()
    const activity: KidsActivity = { ...base, kind: 'book', pages: [{ image: '/kids/media/test/sun.svg', imageAlt: '해', audio, words: [sun], hotspots: [{ wordIndex: 0, x: 50, y: 50 }] }] }
    render(<KidsActivityView activity={activity} play={play} onComplete={complete} />)
    fireEvent.click(screen.getByRole('button', { name: 'sun 듣기' }))
    expect(play).toHaveBeenCalledWith(audio)
    expect(screen.getByRole('button', { name: 'sun 듣기' }).closest('.kids-book-picture')).not.toBeNull()
    expect(Array.from(host.querySelectorAll('button')).every(button => button.textContent === '')).toBe(true)
    expect(host.querySelector('.kids-book-words')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '다음 활동' }))
    expect(complete).toHaveBeenCalledWith({ activityId: 'test', kind: 'book', firstCorrect: null, assisted: false })
  })
})
