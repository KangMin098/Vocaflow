// apps/web/src/components/kids/__tests__/pet-play.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PetCommandPlay, PetToyPlay } from '../PetPlay'
import { commandsFor, listenTarget, TOY_GAMES, TOY_GOODBYE_MS, TOY_SESSION_MS, type PetAction } from '@/lib/play-content/pet-play'

const spoken: string[] = []
vi.mock('@/lib/play-content/speak', () => ({ speakEnglish: (text: string) => { spoken.push(text) } }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {} }))

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  spoken.length = 0
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => { root.unmount() })
  host.remove()
  vi.useRealTimers()
})

const button = (label: RegExp) => [...host.querySelectorAll('button')].find(entry => label.test(entry.getAttribute('aria-label') ?? entry.textContent ?? ''))!

it('공 놀이: Enter(클릭)로 던지면 날아감 → 쫓아감 → 물고 돌아옴 뒤 한 번으로 센다', () => {
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="드래곤" color="#5ed6aa" onClose={() => {}} />) })
  const field = host.querySelector('.play-toy-field')!
  act(() => { button(/공 던지기/).click() })
  expect(field.getAttribute('data-phase')).toBe('fly')
  expect(spoken).toContain(TOY_GAMES.ball.cheer.en)
  act(() => { vi.advanceTimersByTime(700) })
  expect(field.getAttribute('data-phase')).toBe('chase')
  act(() => { vi.advanceTimersByTime(700) })
  expect(field.getAttribute('data-phase')).toBe('back')
  act(() => { vi.advanceTimersByTime(800) })
  expect(field.getAttribute('data-phase')).toBe('cheer')
  expect(host.querySelector('.play-toy-rounds')!.getAttribute('aria-label')).toBe(`${TOY_GAMES.ball.rounds}번 중 1번 했어요`)
})

it('한 판은 10초 안에 스스로 끝난다', () => {
  const onClose = vi.fn()
  act(() => { root.render(<PetToyPlay toy="yarn" petArt="/kids/lumi-1.webp" petName="루미" color="#b8a4ff" onClose={onClose} />) })
  act(() => { vi.advanceTimersByTime(TOY_SESSION_MS) })
  expect(onClose).not.toHaveBeenCalled()
  act(() => { vi.advanceTimersByTime(TOY_GOODBYE_MS) })
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('별 놀이: 별 다섯 개를 모두 켜면 마법 한 번', () => {
  act(() => { root.render(<PetToyPlay toy="wand" petArt="/kids/nova-1.webp" petName="노바" color="#5ec8ff" onClose={() => {}} />) })
  for (let index = 1; index <= 5; index += 1) act(() => { button(new RegExp(`별 ${index}번`)).click() })
  expect(host.querySelector('.play-toy-field')!.getAttribute('data-phase')).toBe('cheer')
  expect(spoken).toContain(TOY_GAMES.wand.cheer.en)
})

it('영어로 부르기: 카드를 누르면 영어로 들려주고 그 동작을 시킨다', () => {
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="dragon" petName="드래곤" onAct={action => acts.push(action)} />) })
  act(() => { button(/Jump!/).click() })
  expect(spoken).toEqual(['Jump!'])
  expect(acts).toEqual(['jump'])
})

it('듣고 맞히기: 틀리면 다시 들려주고(잃는 것 없음), 맞히면 동작한다', () => {
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="sera" petName="세라" onAct={action => acts.push(action)} />) })
  act(() => { button(/듣고 맞히기/).click() })
  const cards = commandsFor('sera')
  const target = listenTarget(0, cards)
  expect(spoken.at(-1)).toBe(target.en)
  const wrong = cards.find(card => card.action !== target.action)!
  act(() => { button(new RegExp(`^${wrong.en.replace(/[!?.]/g, '\\$&')} 고르기`)).click() })
  expect(acts).toEqual([])
  expect(spoken.at(-1)).toBe(target.en)
  act(() => { button(new RegExp(`^${target.en.replace(/[!?.]/g, '\\$&')} 고르기`)).click() })
  expect(acts).toEqual([target.action])
})
