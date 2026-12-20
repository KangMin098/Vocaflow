// apps/web/src/components/kids/__tests__/pet-wish.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PetWishCard, usePetWish, WISH_JOY_MS } from '../PetWish'
import { CARE_ITEMS } from '@/lib/play-content/pet-care'
import { wishChoices, wishFor, wishToken } from '@/lib/play-content/pet-wish'
import type { CompanionId } from '@/lib/play-content/companions'

const spoken: { text: string; rate?: number }[] = []
vi.mock('@/lib/play-content/speak', () => ({ speakEnglish: (text: string, rate?: number) => { spoken.push({ text, rate }) } }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {} }))

const CHILD = '11111111-2222-4333-8444-555555555555'
const KEY = `everyen-play-wish:${CHILD}`
const DAY = 20_431
const PET: CompanionId = 'dragon'

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  spoken.length = 0
  localStorage.clear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => { root.unmount() })
  host.remove()
  vi.useRealTimers()
})

/** 돌봄 칸에서 그 물건을 준 경우(grant 직접 호출)도 함께 본다 */
function Harness({ day = DAY }: { day?: number }) {
  const state = usePetWish(CHILD, PET, day)
  return <>
    <PetWishCard state={state} petName="드래곤" petArt="/kids/dragon-2.webp" color="#5ed6aa" />
    <button type="button" data-testid="give" onClick={() => state.grant()}>give</button>
  </>
}

const choice = (id: string) => host.querySelector<HTMLButtonElement>(`.play-wish-choices button[aria-label^="${CARE_ITEMS.find(item => item.id === id)!.name}"]`)!
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]

const listenButton = () => host.querySelector<HTMLButtonElement>('.play-wish-replay')!
const bubble = () => host.querySelector('.play-wish-bubble')!.textContent ?? ''
/** 먼저 「듣기」를 누른다 */
function listenOnce() { act(() => { listenButton().click() }) }

it('처음에는 소리를 저절로 내지 않고 「듣기」 버튼만 보이며, 영어 글자는 숨긴다', () => {
  const wish = wishFor(DAY, PET)
  act(() => { root.render(<Harness />) })
  expect(spoken).toEqual([])
  expect(listenButton().textContent).toContain('Listen'); expect(listenButton().getAttribute('aria-label')).toContain('듣기')
  expect(listenButton().textContent).not.toContain('다시')
  expect(bubble()).not.toContain(wish.en)
  // 듣기 전에는 고를 카드가 잠겨 있다(읽거나 찍어서 고르지 않게)
  const cards = [...host.querySelectorAll<HTMLButtonElement>('.play-wish-choices button')]
  expect(cards).toHaveLength(4)
  expect(cards.every(card => card.disabled)).toBe(true)
  expect(stored()).not.toContain(wishToken(DAY, PET, 'heard'))
})

it('「듣기」를 누르면 영어로 들려주고 들은 것으로 남지만, 고르기 전까지 글자는 여전히 숨긴다', () => {
  const wish = wishFor(DAY, PET)
  act(() => { root.render(<Harness />) })
  listenOnce()
  expect(spoken.map(entry => entry.text)).toEqual([wish.en])
  expect(stored()).toContain(wishToken(DAY, PET, 'heard'))
  expect(bubble()).not.toContain(wish.en)
  expect(listenButton().textContent).toContain('Again'); expect(listenButton().getAttribute('aria-label')).toContain('다시 듣기')
  // 같은 날 다시 열면 이미 들었으니 바로 고를 수 있다 — 소리는 저절로 나지 않는다
  act(() => { root.unmount() })
  root = createRoot(host)
  spoken.length = 0
  act(() => { root.render(<Harness />) })
  expect(spoken).toEqual([])
  expect(bubble()).not.toContain(wish.en)
  expect([...host.querySelectorAll<HTMLButtonElement>('.play-wish-choices button')].every(card => !card.disabled)).toBe(true)
})

it('고를 카드 네 장은 금화 없이 「이거예요!」로 고른다', () => {
  act(() => { root.render(<Harness />) })
  expect(host.textContent).toContain('금화는 쓰지 않아요')
  listenOnce()
  const cards = [...host.querySelectorAll('.play-wish-choices button')]
  expect(cards).toHaveLength(4)
  for (const card of cards) {
    expect(card.textContent).toContain('This one!')
    expect((card as HTMLButtonElement).disabled).toBe(false)
  }
  expect(host.textContent).toContain('금화는 쓰지 않아요')
  expect(wishChoices(DAY, PET).every(id => choice(id))).toBe(true)
})

it('틀리게 고르면 잃는 것 없이 영어 글자와 「다시 들어 봐요」가 나오고, 누르면 천천히 다시 들려준다', () => {
  const wish = wishFor(DAY, PET)
  act(() => { root.render(<Harness />) })
  listenOnce()
  spoken.length = 0
  const wrong = wishChoices(DAY, PET).find(id => id !== wish.want)!
  act(() => { choice(wrong).click() })
  expect(stored()).not.toContain(wishToken(DAY, PET, 'done'))
  expect(bubble()).toContain(wish.en)
  expect(bubble()).not.toContain(wish.ko)
  const again = [...host.querySelectorAll('button')].find(entry => entry.textContent?.includes('다시 들어 봐요'))!
  expect(again).toBeTruthy()
  act(() => { again.click() })
  expect(spoken.at(-1)).toEqual({ text: wish.en, rate: 0.7 })
  // 틀린 카드도 다시 누를 수 있고, 여전히 네 장이 그대로다
  expect(host.querySelectorAll('.play-wish-choices button')).toHaveLength(4)
})

it('맞게 고르면 고마움 한 마디·하트·기쁨 모션이 나오고, 그날은 들어준 것으로 남는다', () => {
  const wish = wishFor(DAY, PET)
  act(() => { root.render(<Harness />) })
  listenOnce()
  spoken.length = 0
  act(() => { choice(wish.want).click() })
  expect(spoken.map(entry => entry.text)).toEqual([wish.thanks.en])
  expect(host.querySelector('.play-wish-pet')!.hasAttribute('data-joy')).toBe(true)
  expect(host.querySelectorAll('.play-wish-hearts svg').length).toBeGreaterThan(0)
  expect(bubble()).toContain(wish.thanks.en)
  expect(stored()).toContain(wishToken(DAY, PET, 'done'))
  expect(host.querySelector('.play-wish-choices')).toBeNull()
  expect(host.textContent).toContain('오늘 부탁을 들어줬어요')
  act(() => { vi.advanceTimersByTime(WISH_JOY_MS) })
  expect(host.querySelector('.play-wish-pet')!.hasAttribute('data-joy')).toBe(false)
  // 들어준 뒤에는 영어 글자와 뜻을 함께 본다
  expect(bubble()).toContain(wish.en)
  expect(bubble()).toContain(wish.ko)
  // 이미 들어준 부탁은 다시 반응하지 않는다(하루 한 번)
  spoken.length = 0
  act(() => { host.querySelector<HTMLButtonElement>('[data-testid="give"]')!.click() })
  expect(spoken).toEqual([])
})

it('돌봄 칸에서 그 물건을 주어도 들어준 것이 된다(듣기 전이어도)', () => {
  act(() => { root.render(<Harness />) })
  act(() => { host.querySelector<HTMLButtonElement>('[data-testid="give"]')!.click() })
  expect(stored()).toContain(wishToken(DAY, PET, 'done'))
  act(() => { vi.advanceTimersByTime(WISH_JOY_MS) })
  expect(bubble()).toContain(wishFor(DAY, PET).en)
})

it('다음 날에는 새 부탁을 다시 「듣기」부터 시작한다', () => {
  act(() => { root.render(<Harness />) })
  listenOnce()
  act(() => { choice(wishFor(DAY, PET).want).click() })
  act(() => { root.unmount() })
  root = createRoot(host)
  spoken.length = 0
  act(() => { root.render(<Harness day={DAY + 1} />) })
  expect(spoken).toEqual([])
  expect(bubble()).not.toContain(wishFor(DAY + 1, PET).en)
  listenOnce()
  expect(spoken.map(entry => entry.text)).toEqual([wishFor(DAY + 1, PET).en])
  expect(host.querySelectorAll('.play-wish-choices button')).toHaveLength(4)
})
