// apps/web/src/components/kids/__tests__/choice-order-view.test.tsx
// @vitest-environment happy-dom
// R16: 화면이 그릴 때 보기 차례를 「활동 id + 시도 번호」로 섞는다 — 정답 판정은 자리와 무관하다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KidsActivityView } from '../Activities'
import type { KidsActivity, KidsWord } from '../contracts'
import { orderActivityChoices } from '@/lib/play-content/choice-order'

const audio = '/kids/media/test/audio.mp3'
const word = (w: string, ko: string): KidsWord => ({ word: w, ko, kind: 'shape', value: w, audio })
const sun = word('sun', '해'), moon = word('moon', '달'), star = word('star', '별')
const base = { instruction: '들어요', instructionAudio: audio }
let root: Root | null = null
const host = document.createElement('div')
document.body.append(host)
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
function render(node: React.ReactNode) { root = createRoot(host); act(() => root?.render(node)) }
afterEach(() => { act(() => root?.unmount()); root = null; host.innerHTML = ''; vi.restoreAllMocks(); window.localStorage.clear() })
const labels = (names: string[]) => Array.from(host.querySelectorAll('button')).map(b => b.getAttribute('aria-label')).filter((n): n is string => !!n && names.includes(n))

describe('KidsActivityView choice order (R16)', () => {
  const listen: KidsActivity = { ...base, id: 'u1-d1-listen-1', kind: 'listen', target: sun, choices: [moon, star, sun] }

  it('draws the choices in the seeded order for that attempt', () => {
    for (const attempt of [0, 1, 2, 3]) {
      render(<KidsActivityView activity={listen} choiceAttempt={attempt} play={vi.fn()} onComplete={vi.fn()} />)
      const expected = (orderActivityChoices(listen, attempt) as Extract<KidsActivity, { kind: 'listen' }>).choices.map(c => c.ko)
      expect(labels(['해', '달', '별'])).toEqual(expected)
      act(() => root?.unmount()); root = null; host.innerHTML = ''
    }
  })

  it('still judges by the word, wherever the answer sits', async () => {
    const complete = vi.fn()
    render(<KidsActivityView activity={listen} choiceAttempt={5} play={vi.fn()} onComplete={complete} />)
    act(() => { host.querySelector<HTMLButtonElement>('button[aria-label="해"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label="Next activity"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(complete).toHaveBeenCalledWith(expect.objectContaining({ activityId: 'u1-d1-listen-1', firstCorrect: true, firstResponse: ['sun'] }))
  })

  it('counts an attempt per opening on this device when no attempt is given', () => {
    render(<KidsActivityView activity={listen} play={vi.fn()} onComplete={vi.fn()} />)
    act(() => root?.unmount()); root = null
    render(<KidsActivityView activity={listen} play={vi.fn()} onComplete={vi.fn()} />)
    expect(JSON.parse(window.localStorage.getItem('everyen-play-choice-try:v1') ?? '{}')['u1-d1-listen-1']).toBe(2)
  })

  it('puts same/different on the seeded side for sound-compare', () => {
    const compare: KidsActivity = { ...base, id: 'u1-d2-compare-1', kind: 'sound-compare', pair: [sun, moon] }
    const orders = new Set<string>()
    for (const attempt of [0, 1, 2, 3, 4, 5, 6, 7]) {
      render(<KidsActivityView activity={compare} choiceAttempt={attempt} play={vi.fn()} onComplete={vi.fn()} />)
      const shown = labels(['같은 소리', '다른 소리'])
      const sides = (orderActivityChoices(compare, attempt) as Extract<KidsActivity, { kind: 'sound-compare' }>).sides!
      expect(shown).toEqual(sides.map(s => s === 'same' ? '같은 소리' : '다른 소리'))
      orders.add(shown.join('|'))
      act(() => root?.unmount()); root = null; host.innerHTML = ''
    }
    expect(orders.size).toBe(2)
  })

  it('leaves other activities as given', () => {
    const repeat: KidsActivity = { ...base, id: 'r', kind: 'repeat', target: sun }
    render(<KidsActivityView activity={repeat} play={vi.fn()} onComplete={vi.fn()} />)
    expect(window.localStorage.getItem('everyen-play-choice-try:v1')).toBeNull()
  })
})
