// apps/web/src/components/kids/__tests__/pet-play.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PetCommandPlay, PetToyPlay, VOICE_LISTEN_MS } from '../PetPlay'
import { commandsFor, listenTarget, ORDER_PRAISE, TOY_GAMES, TOY_GOODBYE_MS, TOY_SESSION_MS, toyOrder, type PetAction } from '@/lib/play-content/pet-play'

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

it('장난감 놀이를 열면 이번 차례 영어 지시를 한 줄로 보여 주고 소리로 들려준다', () => {
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="드래곤" color="#5ed6aa" onClose={() => {}} />) })
  const order = toyOrder('ball', 0)
  expect(spoken).toEqual([order.en])
  expect(host.querySelector('.play-toy-order')!.textContent).toContain(order.en)
  // 목표 거리 표시와 거리 버튼이 지시를 따른다
  expect(host.querySelector('.play-toy-marks i[data-target]')).not.toBeNull()
  expect(host.querySelector('.play-toy-power button[data-target]')!.textContent).toBe('멀리')
  // 다시 듣기
  spoken.length = 0
  act(() => { host.querySelector<HTMLButtonElement>('.play-toy-order-say')!.click() })
  expect(spoken).toEqual([order.en])
})

/** 날아감 → 쫓아감 → 물고 돌아옴(단계마다 따로 흘려 보낸다) */
function fetchBack() { for (const ms of [700, 700, 800]) act(() => { vi.advanceTimersByTime(ms) }) }

it('공 놀이: 지시한 거리로 던지면 그 거리를 칭찬하고, 다음 차례에는 새 지시를 들려준다', () => {
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="드래곤" color="#5ed6aa" onClose={() => {}} />) })
  act(() => { button(/^멀리$/).click() })
  fetchBack()
  expect(spoken).toContain(ORDER_PRAISE.far.en)
  act(() => { vi.advanceTimersByTime(800) })
  expect(spoken.at(-1)).toBe(toyOrder('ball', 1).en)
  expect(host.querySelector('.play-toy-order')!.textContent).toContain(toyOrder('ball', 1).en)
  // 지시와 다른 거리로 던져도 잡아 오고 한 번으로 센다(잃는 것 없음)
  act(() => { button(/^멀리$/).click() })
  fetchBack()
  expect(spoken.at(-1)).toBe('Got it!')
  expect(host.querySelector('.play-toy-rounds')!.getAttribute('aria-label')).toBe(`${TOY_GAMES.ball.rounds}번 중 2번 했어요`)
})

it('털실 놀이: 「Roll it far!」 지시에는 끝 선까지 굴려야 성공한다', () => {
  act(() => { root.render(<PetToyPlay toy="yarn" petArt="/kids/lumi-1.webp" petName="루미" color="#b8a4ff" onClose={() => {}} />) })
  expect(spoken).toEqual([toyOrder('yarn', 0).en])
  const field = host.querySelector('.play-toy-field')!
  const yarn = button(/털실 굴리기/)
  for (let i = 0; i < 3; i += 1) act(() => { yarn.click() })
  expect(field.getAttribute('data-phase')).toBe('ready')
  act(() => { yarn.click() })
  expect(field.getAttribute('data-phase')).toBe('cheer')
  // 다음 차례는 「조금」 — 목표선이 가운데로 옮겨 가고, 세 번이면 닿는다
  act(() => { vi.advanceTimersByTime(1_000) })
  expect(spoken.at(-1)).toBe(toyOrder('yarn', 1).en)
  expect(host.querySelector('.play-toy-goal')!.hasAttribute('data-near')).toBe(true)
  for (let i = 0; i < 3; i += 1) act(() => { yarn.click() })
  expect(field.getAttribute('data-phase')).toBe('cheer')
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

// ── 말해서 부르기(음성 인식 흉내) ─────────────────────────────
type FakeResult = { isFinal: boolean; length: number; 0: { transcript: string; confidence: number } }
class FakeRecognition {
  static made: FakeRecognition[] = []
  lang = ''; continuous = true; interimResults = false; maxAlternatives = 3
  started = 0; stopped = 0
  onresult: ((event: { resultIndex: number; results: FakeResult[] }) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  onstart: (() => void) | null = null
  constructor() { FakeRecognition.made.push(this) }
  start() { this.started += 1 }
  stop() { this.stopped += 1; this.onend?.() }
  abort() { this.stopped += 1 }
  say(text: string, isFinal = false) { this.onresult?.({ resultIndex: 0, results: [{ isFinal, length: 1, 0: { transcript: text, confidence: 0.9 } }] }) }
}
const withRecognition = (guardianOn = true) => { FakeRecognition.made = []; (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = FakeRecognition; localStorage.setItem('everyen-play-voice-commands', guardianOn ? 'on' : 'off') }
const withoutRecognition = () => { delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition; delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition }

it('음성 인식이 없는 기기: 「말해서 부르기」 없이 지금처럼 카드로 부른다', () => {
  withoutRecognition()
  act(() => { root.render(<PetCommandPlay companionId="dragon" petName="드래곤" onAct={() => {}} />) })
  expect([...host.querySelectorAll('button')].some(entry => /말해서 부르기/.test(entry.textContent ?? ''))).toBe(false)
  expect(host.textContent).toContain('카드를 누르면 영어로 불러요')
})

it('보호자가 켜지 않은 기기: 음성 인식이 있어도 「말해서 부르기」를 숨긴다(기본 끔)', () => {
  withRecognition(false)
  localStorage.removeItem('everyen-play-voice-commands')
  act(() => { root.render(<PetCommandPlay companionId="dragon" petName="드래곤" onAct={() => {}} />) })
  expect([...host.querySelectorAll('button')].some(entry => /말해서 부르기/.test(entry.textContent ?? ''))).toBe(false)
  expect(FakeRecognition.made).toHaveLength(0)
})

it('말해서 부르기: 버튼을 누를 때만 듣기 시작하고, 핵심 낱말이 들리면 동료가 그 동작을 한다(앱이 대신 말하지 않음)', () => {
  withRecognition()
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="dragon" petName="드래곤" onAct={action => acts.push(action)} />) })
  // 화면이 떠도 마이크(인식)는 시작하지 않는다
  expect(FakeRecognition.made).toHaveLength(0)
  act(() => { button(/말해서 부르기/).click() })
  const rec = FakeRecognition.made[0]
  expect(rec.started).toBe(1)
  expect(rec.lang).toBe('en-US')
  expect(host.textContent).toContain('듣고 있어요')
  act(() => { rec.say('ok jump') })
  expect(acts).toEqual(['jump'])
  expect(spoken).toEqual([])
  expect(host.querySelector('.play-command-voice')!.getAttribute('data-state')).toBe('heard')
  expect(host.querySelector('[data-action="jump"]')!.hasAttribute('data-yes')).toBe(true)
  // 최종 결과가 또 와도 두 번 움직이지 않는다
  act(() => { rec.say('ok jump', true) })
  expect(acts).toEqual(['jump'])
  withoutRecognition()
})

it('말해서 부르기: 알아듣지 못하면 탓하지 않고 다시 말하거나 카드를 누르게 한다', () => {
  withRecognition()
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="lumi" petName="루미" onAct={action => acts.push(action)} />) })
  act(() => { button(/말해서 부르기/).click() })
  const rec = FakeRecognition.made[0]
  act(() => { rec.say('banana', true); rec.onend?.() })
  expect(acts).toEqual([])
  const status = host.querySelector('.play-command-voice')!
  expect(status.getAttribute('data-state')).toBe('again')
  expect(status.textContent).toContain('귀를 쫑긋')
  expect(status.textContent).not.toMatch(/틀렸|실패|못 했/)
  withoutRecognition()
})

it('말해서 부르기: 마이크를 쓸 수 없으면 카드로 넘어가고 버튼을 거둔다', () => {
  withRecognition()
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="dragon" petName="드래곤" onAct={action => acts.push(action)} />) })
  act(() => { button(/말해서 부르기/).click() })
  const rec = FakeRecognition.made[0]
  act(() => { rec.onerror?.({ error: 'not-allowed' }); rec.onend?.() })
  expect(host.querySelector('.play-command-voice')!.textContent).toContain('카드를 눌러서 불러요')
  expect([...host.querySelectorAll('button')].some(entry => /말해서 부르기/.test(entry.textContent ?? ''))).toBe(false)
  act(() => { button(/Dance!/).click() })
  expect(acts).toEqual(['dance'])
  withoutRecognition()
})

it('말해서 부르기: 조용하면 정해진 시간 뒤 스스로 멈춘다', () => {
  withRecognition()
  act(() => { root.render(<PetCommandPlay companionId="dragon" petName="드래곤" onAct={() => {}} />) })
  act(() => { button(/말해서 부르기/).click() })
  act(() => { vi.advanceTimersByTime(VOICE_LISTEN_MS) })
  expect(FakeRecognition.made[0].stopped).toBe(1)
  expect(host.querySelector('.play-command-voice')!.getAttribute('data-state')).toBe('again')
  withoutRecognition()
})
