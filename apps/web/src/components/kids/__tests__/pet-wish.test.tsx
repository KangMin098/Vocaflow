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

it('처음 보는 날에는 부탁을 영어로 한 번 들려주고, 같은 날 다시 열면 소리 없이 글로만 보인다', () => {
  const wish = wishFor(DAY, PET)
  act(() => { root.render(<Harness />) })
  expect(spoken.map(entry => entry.text)).toEqual([wish.en])
  expect(stored()).toContain(wishToken(DAY, PET, 'heard'))
  expect(host.querySelector('.play-wish-bubble')!.textContent).toContain(wish.en)
  act(() => { root.unmount() })
  root = createRoot(host)
  spoken.length = 0
  act(() => { root.render(<Harness />) })
  expect(spoken).toEqual([])
  expect(host.querySelector('.play-wish-bubble')!.textContent).toContain(wish.en)
})

it('고를 카드 네 장은 금화 없이 「이거예요!」로 고른다', () => {
  act(() => { root.render(<Harness />) })
  const cards = [...host.querySelectorAll('.play-wish-choices button')]
  expect(cards).toHaveLength(4)
  for (const card of cards) {
    expect(card.textContent).toContain('이거예요!')
    expect((card as HTMLButtonElement).disabled).toBe(false)
  }
  expect(host.textContent).toContain('금화는 쓰지 않아요')
  expect(wishChoices(DAY, PET).every(id => choice(id))).toBe(true)
})

it('틀리게 고르면 잃는 것 없이 「다시 들어 봐요」만 나오고, 누르면 천천히 다시 들려준다', () => {
  const wish = wishFor(DAY, PET)
  act(() => { root.render(<Harness />) })
  spoken.length = 0
  const wrong = wishChoices(DAY, PET).find(id => id !== wish.want)!
  act(() => { choice(wrong).click() })
  expect(stored()).not.toContain(wishToken(DAY, PET, 'done'))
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
  spoken.length = 0
  act(() => { choice(wish.want).click() })
  expect(spoken.map(entry => entry.text)).toEqual([wish.thanks.en])
  expect(host.querySelector('.play-wish-pet')!.hasAttribute('data-joy')).toBe(true)
  expect(host.querySelectorAll('.play-wish-hearts svg').length).toBeGreaterThan(0)
  expect(host.querySelector('.play-wish-bubble')!.textContent).toContain(wish.thanks.en)
  expect(stored()).toContain(wishToken(DAY, PET, 'done'))
  expect(host.querySelector('.play-wish-choices')).toBeNull()
  expect(host.textContent).toContain('오늘 부탁을 들어줬어요')
  act(() => { vi.advanceTimersByTime(WISH_JOY_MS) })
  expect(host.querySelector('.play-wish-pet')!.hasAttribute('data-joy')).toBe(false)
  expect(host.querySelector('.play-wish-bubble')!.textContent).toContain(wish.ko)
  // 이미 들어준 부탁은 다시 반응하지 않는다(하루 한 번)
  spoken.length = 0
  act(() => { host.querySelector<HTMLButtonElement>('[data-testid="give"]')!.click() })
  expect(spoken).toEqual([])
})

it('돌봄 칸에서 그 물건을 주어도 들어준 것이 된다', () => {
  act(() => { root.render(<Harness />) })
  act(() => { host.querySelector<HTMLButtonElement>('[data-testid="give"]')!.click() })
  expect(stored()).toContain(wishToken(DAY, PET, 'done'))
})

it('다음 날에는 새 부탁이 처음부터 다시 나온다', () => {
  act(() => { root.render(<Harness />) })
  act(() => { choice(wishFor(DAY, PET).want).click() })
  act(() => { root.unmount() })
  root = createRoot(host)
  spoken.length = 0
  act(() => { root.render(<Harness day={DAY + 1} />) })
  expect(spoken.map(entry => entry.text)).toEqual([wishFor(DAY + 1, PET).en])
  expect(host.querySelectorAll('.play-wish-choices button')).toHaveLength(4)
})
