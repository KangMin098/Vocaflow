// apps/web/src/components/kids/papercut/__tests__/paper-today-steps.test.tsx
// @vitest-environment happy-dom
// 오늘의 책 오린 종이 장면 — 질문 · 다 읽음 · 책갈피. 옛 화면과 같은 접근 이름·역할·문장, 고른 뒤 잠김, 정답 표시가 색만이 아님.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PaperTodayAsk, PaperTodayBookmark, PaperTodayDone, todayPipState } from '../PaperTodayBookSteps'
import { PapercutRoot } from '../PapercutRoot'
import type { BookQuestion } from '@/lib/play-content/motto'

const mocks = vi.hoisted(() => ({ sfx: vi.fn(), sfxStep: vi.fn() }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: mocks.sfx, sfxStep: mocks.sfxStep }))
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => React.createElement('img', { src, alt }) }))

let root: Root, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.clearAllMocks(); window.localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const question: BookQuestion = {
  promptAudio: '/kids/media/test/q1.m4a',
  prompt: 'Who has the hat?',
  choices: [
    { image: '/kids/media/test/a.webp', imageAlt: '모자를 쓴 아이' },
    { image: '/kids/media/test/b.webp', imageAlt: '강아지' },
    { image: '/kids/media/test/c.webp', imageAlt: '나무' },
  ],
  answer: '',
}
type AskProps = React.ComponentProps<typeof PaperTodayAsk>
function askProps(over: Partial<AskProps> = {}): AskProps {
  return { question, index: 1, total: 3, picked: null, shown: null, speaking: false, onReplay: vi.fn(), onChoose: vi.fn(), ...over }
}
async function render(node: React.ReactNode) { await act(async () => root.render(<PapercutRoot screen="activity">{node}</PapercutRoot>)) }
const byLabel = (name: string) => host.querySelector<HTMLButtonElement>(`[aria-label="${name}"]`)!
const cards = () => [...host.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="그림 고르기"] button')]
const live = () => host.querySelector('[aria-live="polite"]')!

describe('PaperTodayAsk — picture question on a paper board', () => {
  it('changes displayed art while submitting the original question image', async () => {
    const p = askProps({ displayImage: () => '/kids/papercut/story/unit-fit-first-picnic/p1.webp' })
    await render(<PaperTodayAsk {...p} />)
    expect(cards()[0].querySelector('img')?.getAttribute('src')).toBe('/kids/papercut/story/unit-fit-first-picnic/p1.webp')
    await act(async () => cards()[0].click())
    expect(p.onChoose).toHaveBeenCalledWith(question.choices[0].image)
  })
  it('keeps the classic labels: hear the question, a picture group, one button per choice named by its alt', async () => {
    const p = askProps()
    await render(<PaperTodayAsk {...p} />)
    const horn = byLabel('질문 듣기')
    expect(horn.querySelector('[data-papercut-art="HornBird"]')).not.toBeNull()
    expect(cards().map(card => card.getAttribute('aria-label'))).toEqual(['모자를 쓴 아이', '강아지', '나무'])
    expect(cards().every(card => !card.disabled)).toBe(true)
    expect(host.querySelector('[lang="en"]')?.textContent).toBe('Who has the hat?')
    expect(host.querySelector('.pc-sr')?.textContent).toBe('2 / 3')
    expect(host.querySelectorAll('.pt-leaf')).toHaveLength(3)
    expect([...host.querySelectorAll('.pt-leaf')].map(leaf => leaf.getAttribute('data-state'))).toEqual(['done', 'current', 'next'])
    expect(live().textContent).toBe('')
  })

  it('calls onReplay from the horn bird and onChoose with the picture', async () => {
    const p = askProps()
    await render(<PaperTodayAsk {...p} />)
    await act(async () => byLabel('질문 듣기').click())
    expect(p.onReplay).toHaveBeenCalledTimes(1)
    await act(async () => cards()[1].click())
    expect(p.onChoose).toHaveBeenCalledWith('/kids/media/test/b.webp')
  })

  it('the horn bird sings while the question plays', async () => {
    await render(<PaperTodayAsk {...askProps({ speaking: true })} />)
    expect(byLabel('질문 듣기').getAttribute('data-speaking')).toBe('true')
    expect(byLabel('질문 듣기').querySelector('[data-singing="true"]')).not.toBeNull()
  })

  it('locks every choice once a picture is picked (before the answer is known)', async () => {
    const p = askProps({ picked: '/kids/media/test/a.webp' })
    await render(<PaperTodayAsk {...p} />)
    expect(cards().every(card => card.disabled)).toBe(true)
    expect(cards()[0].getAttribute('data-picked')).toBe('true')
    expect(cards()[1].getAttribute('data-picked')).toBe('false')
    expect(cards()[0].hasAttribute('data-correct')).toBe(false)
    expect(live().textContent).toBe('')
  })

  it('a right pick gets a check-mark shape (not only a colour), Pip cheers and the live region says 맞았어요!', async () => {
    await render(<PaperTodayAsk {...askProps({ picked: '/kids/media/test/a.webp', shown: '/kids/media/test/a.webp' })} />)
    expect(cards()[0].getAttribute('data-correct')).toBe('true')
    expect(cards()[0].querySelector('[data-mark="correct"] path[stroke-linecap="round"]')).not.toBeNull()
    expect(cards()[1].getAttribute('data-correct')).toBe('false')
    expect(cards()[1].querySelector('[data-mark]')).toBeNull()
    expect(host.querySelector('.pt-ask-pip')?.getAttribute('data-pip')).toBe('cheer')
    expect(live().textContent).toBe('맞았어요!')
  })

  it('a wrong pick folds, the right picture is marked, Pip looks and the live region says 이 그림이었어요.', async () => {
    await render(<PaperTodayAsk {...askProps({ picked: '/kids/media/test/b.webp', shown: '/kids/media/test/a.webp' })} />)
    expect(cards()[1].getAttribute('data-correct')).toBe('false')
    expect(cards()[1].classList.contains('pc-fold')).toBe(true)
    expect(cards()[0].classList.contains('pc-fold')).toBe(false)
    expect(cards()[0].querySelector('[data-mark="correct"]')).not.toBeNull()
    expect(host.querySelector('.pt-ask')?.getAttribute('data-result')).toBe('wrong')
    expect(host.querySelector('.pt-ask-pip')?.getAttribute('data-pip')).toBe('look')
    expect(mocks.sfx).toHaveBeenCalledWith('paper-swish')
    expect(live().textContent).toBe('이 그림이었어요.')
  })

  it('Pip state follows the reveal and the sound', () => {
    expect(todayPipState({ picked: null, shown: null, speaking: false })).toBe('point')
    expect(todayPipState({ picked: null, shown: null, speaking: true })).toBe('listen')
    expect(todayPipState({ picked: 'a', shown: null, speaking: false })).toBe('look')
    expect(todayPipState({ picked: 'a', shown: 'a', speaking: false })).toBe('cheer')
    expect(todayPipState({ picked: 'b', shown: 'a', speaking: false })).toBe('look')
  })

  it('works without an English prompt', async () => {
    await render(<PaperTodayAsk {...askProps({ question: { ...question, prompt: undefined } })} />)
    expect(host.querySelector('.pt-prompt')).toBeNull()
  })
})

describe('PaperTodayDone — reward scene', () => {
  it('says the book is done for screen readers, draws book + stamp + stars + cheering Pip, and closes', async () => {
    vi.useFakeTimers()
    try {
      const onClose = vi.fn()
      await render(<PaperTodayDone onClose={onClose} />)
      expect(host.textContent).toContain('오늘의 책을 다 읽었어요!')
      const reward = host.querySelector('.pt-reward')!
      expect(reward.querySelector('[data-papercut-art="OpenBook"]')).not.toBeNull()
      expect(reward.querySelector('[data-papercut-art="Stamp"]')).not.toBeNull()
      expect(reward.querySelectorAll('[data-papercut-art="PaperStar"]')).toHaveLength(3)
      expect(reward.querySelector('[data-pip-state="cheer"]')).not.toBeNull()
      await act(async () => { vi.advanceTimersByTime(1000) })
      expect(mocks.sfx).toHaveBeenCalledWith('paper-flap')
      await act(async () => byLabel('닫기').click())
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(host.querySelector('.pt-done-more')).toBeNull()
    } finally { vi.useRealTimers() }
  })

  it('renders the more slot beside the reward', async () => {
    await render(<PaperTodayDone onClose={vi.fn()} more={<button type="button" aria-label="한 권 더" />} />)
    expect(host.querySelector('.pt-done')?.getAttribute('data-more')).toBe('on')
    expect(host.querySelector('.pt-done-more [aria-label="한 권 더"]')).not.toBeNull()
  })
})

describe('PaperTodayBookmark — bookmark scene', () => {
  it('is a status with the visible English line hidden from readers and the Korean sentence for them', async () => {
    const onClose = vi.fn()
    await render(<PaperTodayBookmark onClose={onClose} />)
    const status = host.querySelector('[role="status"]')!
    const english = status.querySelector('[lang="en"]')!
    expect(english.textContent).toBe('Bookmark in. See you tomorrow!')
    expect(english.getAttribute('aria-hidden')).toBe('true')
    expect(status.querySelector('.pc-sr')?.textContent).toBe('책갈피를 꽂았어요. 내일 이 쪽에서 이어 읽어요.')
    expect(status.querySelector('[data-papercut-art="ClosedBook"]')).not.toBeNull()
    await act(async () => byLabel('닫기').click())
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
