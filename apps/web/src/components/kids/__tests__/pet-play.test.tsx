// apps/web/src/components/kids/__tests__/pet-play.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PetCommandPlay, PetRecallPlay, PetToyPlay, VOICE_COMMANDS_CHANGE_EVENT, VOICE_LISTEN_MS } from '../PetPlay'
import { PlayRecallProvider } from '../PlayRecall'
import { commandsFor, listenTarget, ORDER_PRAISE, TOY_GAMES, TOY_GOODBYE_MS, TOY_SESSION_MS, toyOrder, type PetAction } from '@/lib/play-content/pet-play'

const spoken: string[] = []
vi.mock('@/lib/play-content/speak', () => ({ speakEnglish: (text: string) => { spoken.push(text) } }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {}, sfxContext: () => null, sfxLevel: () => 'off', speechPlaying: () => false }))

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  spoken.length = 0
  localStorage.removeItem('everyen-play-handedness')
  localStorage.removeItem('vocaflow-reduced-motion')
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
/** 기억 놀이 그림 보기 — 화면 읽기 이름은 「Picture N」이라(정답을 알려 주지 않게) 낱말은 data-word 로 찾는다 */
const choice = (word: string) => host.querySelector<HTMLButtonElement>(`.play-recall-choices button[data-word="${word}"]`)!

it('공 놀이: Enter(클릭)로 던지면 날아감 → 쫓아감 → 물고 돌아옴 뒤 한 번으로 센다', () => {
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="Dragon" color="#5ed6aa" onClose={() => {}} />) })
  const field = host.querySelector('.play-toy-field')!
  act(() => { button(/^Throw the ball/).click() })
  expect(field.getAttribute('data-phase')).toBe('fly')
  expect(spoken).toContain(TOY_GAMES.ball.cheer.en)
  act(() => { vi.advanceTimersByTime(700) })
  expect(field.getAttribute('data-phase')).toBe('chase')
  act(() => { vi.advanceTimersByTime(700) })
  expect(field.getAttribute('data-phase')).toBe('back')
  act(() => { vi.advanceTimersByTime(800) })
  expect(field.getAttribute('data-phase')).toBe('cheer')
  expect(host.querySelector('.play-toy-rounds')!.getAttribute('aria-label')).toBe(`1 of ${TOY_GAMES.ball.rounds} done`)
})

it('장난감 놀이를 열면 이번 차례 영어 지시를 한 줄로 보여 주고 소리로 들려준다', () => {
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="Dragon" color="#5ed6aa" onClose={() => {}} />) })
  const order = toyOrder('ball', 0)
  expect(spoken).toEqual([order.en])
  expect(host.querySelector('.play-toy-order')!.textContent).toContain(order.en)
  // 목표 거리 표시와 거리 버튼이 지시를 따른다
  expect(host.querySelector('.play-toy-marks i[data-target]')).not.toBeNull()
  expect(host.querySelector('.play-toy-power button[data-target]')!.textContent).toBe('Far')
  // 다시 듣기
  spoken.length = 0
  act(() => { host.querySelector<HTMLButtonElement>('.play-toy-order-say')!.click() })
  expect(spoken).toEqual([order.en])
})

/** 날아감 → 쫓아감 → 물고 돌아옴(단계마다 따로 흘려 보낸다) */
function fetchBack() { for (const ms of [700, 700, 800]) act(() => { vi.advanceTimersByTime(ms) }) }

it('공 놀이: 지시한 거리로 던지면 그 거리를 칭찬하고, 다음 차례에는 새 지시를 들려준다', () => {
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="Dragon" color="#5ed6aa" onClose={() => {}} />) })
  act(() => { button(/^Far$/).click() })
  fetchBack()
  expect(spoken).toContain(ORDER_PRAISE.far.en)
  act(() => { vi.advanceTimersByTime(800) })
  expect(spoken.at(-1)).toBe(toyOrder('ball', 1).en)
  expect(host.querySelector('.play-toy-order')!.textContent).toContain(toyOrder('ball', 1).en)
  // 지시와 다른 거리로 던져도 잡아 오고 한 번으로 센다(잃는 것 없음)
  act(() => { button(/^Far$/).click() })
  fetchBack()
  expect(spoken.at(-1)).toBe('Got it!')
  expect(host.querySelector('.play-toy-rounds')!.getAttribute('aria-label')).toBe(`2 of ${TOY_GAMES.ball.rounds} done`)
})

it('털실 놀이: 「Roll it far!」 지시에는 끝 선까지 굴려야 성공한다', () => {
  act(() => { root.render(<PetToyPlay toy="yarn" petArt="/kids/lumi-1.webp" petName="Lumi" color="#b8a4ff" onClose={() => {}} />) })
  expect(spoken).toEqual([toyOrder('yarn', 0).en])
  const field = host.querySelector('.play-toy-field')!
  const yarn = button(/^Roll the yarn/)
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
  act(() => { root.render(<PetToyPlay toy="yarn" petArt="/kids/lumi-1.webp" petName="Lumi" color="#b8a4ff" onClose={onClose} />) })
  expect(host.querySelector('.play-toy-clock')).not.toBeNull()
  act(() => { vi.advanceTimersByTime(TOY_SESSION_MS) })
  expect(onClose).not.toHaveBeenCalled()
  act(() => { vi.advanceTimersByTime(TOY_GOODBYE_MS) })
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('키보드·스위치로 열면 시간 제한 없이 놀고 「Stop」으로 끝낸다', () => {
  const onClose = vi.fn()
  act(() => { root.render(<PetToyPlay toy="yarn" petArt="/kids/lumi-1.webp" petName="Lumi" color="#b8a4ff" onClose={onClose} keyboard />) })
  expect(host.querySelector('.play-toy-clock')).toBeNull()
  expect(host.querySelector('.play-toy')!.hasAttribute('data-relaxed')).toBe(true)
  act(() => { vi.advanceTimersByTime(TOY_SESSION_MS * 4) })
  expect(onClose).not.toHaveBeenCalled()
  act(() => { button(/^Stop$/).click() })
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('보호자 접근성 설정(편한 손·움직임 줄이기)이 있는 기기는 시간 제한이 없다 — 설정은 읽기만', () => {
  localStorage.setItem('everyen-play-handedness', 'left')
  const onClose = vi.fn()
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="Dragon" color="#5ed6aa" onClose={onClose} />) })
  act(() => { vi.advanceTimersByTime(TOY_SESSION_MS + TOY_GOODBYE_MS) })
  expect(onClose).not.toHaveBeenCalled()
  expect(localStorage.getItem('everyen-play-handedness')).toBe('left')
  act(() => { root.unmount() })
  localStorage.removeItem('everyen-play-handedness')
  localStorage.setItem('vocaflow-reduced-motion', 'on')
  root = createRoot(host)
  act(() => { root.render(<PetToyPlay toy="ball" petArt="/kids/dragon-2.webp" petName="Dragon" color="#5ed6aa" onClose={onClose} />) })
  act(() => { vi.advanceTimersByTime(TOY_SESSION_MS + TOY_GOODBYE_MS) })
  expect(onClose).not.toHaveBeenCalled()
})

it('놀이 중에 키보드를 쓰면 그때부터 시간 제한을 푼다', () => {
  const onClose = vi.fn()
  act(() => { root.render(<PetToyPlay toy="yarn" petArt="/kids/lumi-1.webp" petName="Lumi" color="#b8a4ff" onClose={onClose} />) })
  act(() => { vi.advanceTimersByTime(4_000) })
  act(() => { button(/^Roll the yarn/).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })) })
  expect(host.querySelector('.play-toy-clock')).toBeNull()
  act(() => { vi.advanceTimersByTime(TOY_SESSION_MS + TOY_GOODBYE_MS) })
  expect(onClose).not.toHaveBeenCalled()
})

it('기억 놀이: 흐려진 낱말을 「Remember ___?」로 묻고 그림 셋 중 고른다 — 틀려도 잃지 않고 맞히면 반짝(한국어 없음)', () => {
  // bag·bed·box 는 검토된 그림이 있는 낱말 — bed 만 지금 기억에서 흐려졌다
  act(() => { root.render(<PetRecallPlay growth={{ learnedWords: ['bag', 'bed', 'box'], knownWords: ['bag', 'box'] }} petName="Sera" />) })
  expect(host.querySelector('.play-recall-bubble')!.textContent).toContain('Remember bed?')
  const choices = [...host.querySelectorAll<HTMLButtonElement>('.play-recall-choices button')]
  expect(choices).toHaveLength(3)
  expect(choices.map(entry => entry.getAttribute('data-word')).sort()).toEqual(['bag', 'bed', 'box'])
  // 보기마다 그림이 있고, 화면 읽기 이름은 정답 낱말을 말하지 않는다
  expect(choices.every(entry => entry.querySelector('.play-recall-art'))).toBe(true)
  expect(choices.map(entry => entry.getAttribute('aria-label'))).toEqual(['Picture 1', 'Picture 2', 'Picture 3'])
  expect(host.querySelector('.play-recall')!.textContent).not.toMatch(/[가-힣]/)
  act(() => { choice('bag').click() })
  expect(choice('bag').hasAttribute('data-missed')).toBe(true)
  expect(host.querySelector('.play-recall-status')!.textContent).toContain('You lose nothing')
  act(() => { choice('bed').click() })
  expect(choice('bed').hasAttribute('data-yes')).toBe(true)
  expect(host.querySelector('.play-recall-spark')).not.toBeNull()
  // bed 는 「앉기」 몸짓 낱말 — 동료가 흉내 내며 영어로 말한다
  expect(spoken.at(-1)).toBe('Yes! Bed! Sit!')
  expect(host.querySelector('.play-recall-note')!.textContent).toContain('No coins here')
  expect(host.querySelector('.play-recall')!.textContent).not.toMatch(/[가-힣]/)
})

it('기억 놀이: 낱말 기록이 없거나 흐려진 낱말이 없으면 보이지 않는다', () => {
  act(() => { root.render(<PetRecallPlay growth={{}} petName="Sera" />) })
  expect(host.querySelector('.play-recall')).toBeNull()
  act(() => { root.render(<PetRecallPlay growth={{ learnedWords: ['bag', 'bed', 'box'], knownWords: ['bag', 'bed', 'box'] }} petName="Sera" />) })
  expect(host.querySelector('.play-recall')).toBeNull()
})

it('별 놀이: 별 다섯 개를 모두 켜면 마법 한 번', () => {
  act(() => { root.render(<PetToyPlay toy="wand" petArt="/kids/nova-1.webp" petName="Nova" color="#5ec8ff" onClose={() => {}} />) })
  for (let index = 1; index <= 5; index += 1) act(() => { button(new RegExp(`^Star ${index}$`)).click() })
  expect(host.querySelector('.play-toy-field')!.getAttribute('data-phase')).toBe('cheer')
  expect(spoken).toContain(TOY_GAMES.wand.cheer.en)
})

it('영어로 부르기: 카드를 누르면 영어로 들려주고 그 동작을 시킨다(카드 글자도 재주 동작)', () => {
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="sera" petName="Sera" onAct={action => acts.push(action)} />) })
  act(() => { button(/Jump high!/).click() })
  expect(spoken).toEqual(['Jump high!'])
  expect(acts).toEqual(['jump'])
  expect(host.querySelector('[data-action="jump"]')!.hasAttribute('data-move')).toBe(true)
})

it('영어 재주: 말하기 누적으로 배운 재주만 카드로 보이고, 다음 재주는 이름만(남은 말하기 수 없이)', () => {
  act(() => { root.render(<PetCommandPlay companionId="sera" petName="Sera" onAct={() => {}} speakTotal={12} />) })
  const cards = [...host.querySelectorAll('.play-command-cards button')].map(entry => entry.getAttribute('data-action'))
  expect(cards).toEqual(['sit', 'spin'])
  expect(host.querySelector('.play-command-next')!.textContent).not.toMatch(/\d+ more/)
  expect(host.querySelector('.play-command-next')!.textContent).toContain('Jump high!')
  // 재주가 셋 미만이면 듣고 맞히기는 잠겨 있다
  expect(button(/^Listen and pick/).disabled).toBe(true)
})

it('영어 재주: 새 재주를 배운 날 이 기기에서 한 번 축하한다(영어 음성 + 동작)', () => {
  localStorage.removeItem('everyen-play-tricks:kid-1:sera')
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="sera" petName="Sera" onAct={action => acts.push(action)} speakTotal={12} childId="kid-1" />) })
  expect(host.querySelector('.play-trick-new')!.textContent).toContain('Spin!')
  expect(spoken).toEqual(['New trick! Spin!'])
  expect(acts).toEqual(['spin'])
  expect(localStorage.getItem('everyen-play-tricks:kid-1:sera')).toBe('2')
  act(() => { vi.advanceTimersByTime(3_000) })
  // 다시 열어도 같은 재주로는 축하하지 않는다
  act(() => { root.unmount() })
  root = createRoot(host)
  spoken.length = 0
  act(() => { root.render(<PetCommandPlay companionId="sera" petName="Sera" onAct={() => {}} speakTotal={12} childId="kid-1" />) })
  expect(host.querySelector('.play-trick-new')).toBeNull()
  expect(spoken).toEqual([])
})

it('듣고 맞히기: 틀리면 다시 들려주고(잃는 것 없음), 맞히면 동작한다', () => {
  const acts: PetAction[] = []
  act(() => { root.render(<PetCommandPlay companionId="sera" petName="Sera" onAct={action => acts.push(action)} />) })
  act(() => { button(/^Listen and pick/).click() })
  const cards = commandsFor('sera')
  const target = listenTarget(0, cards)
  expect(spoken.at(-1)).toBe(target.en)
  const wrong = cards.find(card => card.action !== target.action)!
  act(() => { button(new RegExp(`^Pick ${wrong.en.replace(/[!?.]/g, '\\$&')}$`)).click() })
  expect(acts).toEqual([])
  expect(spoken.at(-1)).toBe(target.en)
  act(() => { button(new RegExp(`^Pick ${target.en.replace(/[!?.]/g, '\\$&')}$`)).click() })
  expect(acts).toEqual([target.action])
})

// ── 말해서 부르기(음성 인식 흉내) ─────────────────────────────
type FakeResult = { isFinal: boolean; length: number; 0: { transcript: string; confidence: number } }
class FakeRecognition {
  static made: FakeRecognition[] = []
  /** 브라우저가 답하는 기기 안 인식 상태(SpeechRecognition.available) — Error 면 확인 실패 */
  static status: string | Error = 'available'
  static asked: unknown[] = []
  static available(options: unknown): Promise<string> {
    FakeRecognition.asked.push(options)
    return FakeRecognition.status instanceof Error ? Promise.reject(FakeRecognition.status) : Promise.resolve(FakeRecognition.status)
  }
  lang = ''; continuous = true; interimResults = false; maxAlternatives = 3
  // 실제 브라우저처럼 processLocally 는 프로토타입의 속성(IDL attribute)이다
  private local = false
  get processLocally() { return this.local }
  set processLocally(on: boolean) { this.local = on }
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
const withRecognition = (guardianOn = true, status: string | Error = 'available', ctor: unknown = FakeRecognition) => {
  FakeRecognition.made = []; FakeRecognition.asked = []; FakeRecognition.status = status
  ;(window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = ctor
  localStorage.setItem('everyen-play-voice-commands', guardianOn ? 'on' : 'off')
}
/** 기기 안 처리를 모르는 예전 인식기(소리를 서버로 보내는 기본 인식만) */
class ServerOnlyRecognition {
  static made = 0
  lang = ''; continuous = true; interimResults = false; maxAlternatives = 3
  onresult = null; onerror = null; onend = null; onstart = null
  constructor() { ServerOnlyRecognition.made += 1 }
  start() {}
  stop() {}
  abort() {}
}
/** 기기 안 인식 확인(비동기)까지 마친 화면 */
const renderCommands = async (element: React.ReactElement) => { await act(async () => { root.render(element) }) }
const hasTalkButton = () => host.querySelector('.play-command-mic') !== null
const withoutRecognition = () => { delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition; delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition }

it('음성 인식이 없는 기기: 「말해서 부르기」 없이 지금처럼 카드로 부른다', async () => {
  withoutRecognition()
  localStorage.setItem('everyen-play-voice-commands', 'on')
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={() => {}} />)
  expect(hasTalkButton()).toBe(false)
  expect(host.textContent).toContain('Tap a card to call it.')
  localStorage.removeItem('everyen-play-voice-commands')
})

it('기기 안 인식을 모르는 브라우저(서버 인식만): 보호자가 켜도 「말해서 부르기」를 보이지 않고 인식기를 만들지 않는다', async () => {
  ServerOnlyRecognition.made = 0
  withRecognition(true, 'available', ServerOnlyRecognition)
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={() => {}} />)
  expect(hasTalkButton()).toBe(false)
  expect(host.textContent).toContain('Tap a card to call it.')
  expect(ServerOnlyRecognition.made).toBe(0)
  withoutRecognition()
})

it.each([
  ['언어 팩 없음', 'downloadable'],
  ['언어 팩 받는 중', 'downloading'],
  ['기기 안 인식 불가', 'unavailable'],
  ['확인 실패', new Error('boom')],
] as const)('기기 안 인식이 확인되지 않으면(%s) 「말해서 부르기」를 숨기고 인식기를 만들지 않는다', async (_label, status) => {
  withRecognition(true, status)
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={() => {}} />)
  expect(FakeRecognition.asked).toEqual([{ langs: ['en-US'], processLocally: true }])
  expect(hasTalkButton()).toBe(false)
  expect(FakeRecognition.made).toHaveLength(0)
  withoutRecognition()
})

it('보호자가 켜지 않은 기기: 음성 인식이 있어도 「말해서 부르기」를 숨긴다(기본 끔)', async () => {
  withRecognition(false)
  localStorage.removeItem('everyen-play-voice-commands')
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={() => {}} />)
  expect(hasTalkButton()).toBe(false)
  expect(FakeRecognition.made).toHaveLength(0)
  // 꺼 둔 동안에는 기기 확인도 하지 않는다
  expect(FakeRecognition.asked).toHaveLength(0)
})

it('말해서 부르기: 버튼을 누를 때만 듣기 시작하고, 핵심 낱말이 들리면 동료가 그 동작을 한다(앱이 대신 말하지 않음)', async () => {
  withRecognition()
  const acts: PetAction[] = []
  await renderCommands(<PetCommandPlay companionId="sera" petName="Sera" onAct={action => acts.push(action)} />)
  // 화면이 떠도 마이크(인식)는 시작하지 않는다
  expect(FakeRecognition.made).toHaveLength(0)
  act(() => { button(/^Say it$/).click() })
  const rec = FakeRecognition.made[0]
  expect(rec.started).toBe(1)
  expect(rec.lang).toBe('en-US')
  // 기기 안에서만 인식한다(소리를 서버로 보내지 않는 요청)
  expect(rec.processLocally).toBe(true)
  expect(FakeRecognition.asked).toEqual([{ langs: ['en-US'], processLocally: true }])
  expect(host.textContent).toContain('Listening.')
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

it('말해서 부르기: 알아듣지 못하면 탓하지 않고 다시 말하거나 카드를 누르게 한다', async () => {
  withRecognition()
  const acts: PetAction[] = []
  await renderCommands(<PetCommandPlay companionId="lumi" petName="Lumi" onAct={action => acts.push(action)} />)
  act(() => { button(/^Say it$/).click() })
  const rec = FakeRecognition.made[0]
  act(() => { rec.say('banana', true); rec.onend?.() })
  expect(acts).toEqual([])
  const status = host.querySelector('.play-command-voice')!
  expect(status.getAttribute('data-state')).toBe('again')
  expect(status.textContent).toContain('Say it again, or tap the card.')
  expect(status.textContent).not.toMatch(/wrong|fail|bad/i)
  withoutRecognition()
})

it('말해서 부르기: 마이크를 쓸 수 없으면 카드로 넘어가고 버튼을 거둔다', async () => {
  withRecognition()
  const acts: PetAction[] = []
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={action => acts.push(action)} />)
  act(() => { button(/^Say it$/).click() })
  const rec = FakeRecognition.made[0]
  act(() => { rec.onerror?.({ error: 'not-allowed' }); rec.onend?.() })
  expect(host.querySelector('.play-command-voice')!.textContent).toContain('Tap a card to call it.')
  expect(hasTalkButton()).toBe(false)
  act(() => { button(/Dance!/).click() })
  expect(acts).toEqual(['dance'])
  withoutRecognition()
})

it('말해서 부르기: 조용하면 정해진 시간 뒤 스스로 멈춘다', async () => {
  withRecognition()
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={() => {}} />)
  act(() => { button(/^Say it$/).click() })
  act(() => { vi.advanceTimersByTime(VOICE_LISTEN_MS) })
  expect(FakeRecognition.made[0].stopped).toBe(1)
  expect(host.querySelector('.play-command-voice')!.getAttribute('data-state')).toBe('again')
  withoutRecognition()
})

// ── 기억 놀이: 첫 답 기록 · 낱말 몸짓 ─────────────────────────
const fading = { learnedWords: ['bag', 'bed', 'box'], knownWords: ['bag', 'box'] }

it('기억 놀이: 처음 고른 답 하나만 보기 수와 함께 보내고, 서버가 기록하면 「기억 기록」을 보인다', async () => {
  const submit = vi.fn(async () => ({ correct: false }))
  const acts: PetAction[] = []
  act(() => { root.render(<PlayRecallProvider childId="c" submit={submit}><PetRecallPlay growth={fading} petName="Sera" petArt="/kids/sera-1.webp" companionId="sera" onAct={action => acts.push(action)} /></PlayRecallProvider>) })
  expect(host.querySelector('.play-recall-note')!.textContent).toContain('Your first pick is saved')
  // 첫 답(틀림) — 보낸다. 동료는 정답 낱말(bed → 앉기)을 몸짓 힌트로 보여 준다(큰 무대는 움직이지 않는다)
  await act(async () => { choice('bag').click() })
  expect(submit).toHaveBeenCalledTimes(1)
  expect(submit).toHaveBeenCalledWith('c', 'bed', 'bag', expect.arrayContaining(['bed', 'bag']))
  expect(host.querySelector('.play-recall-pet')!.getAttribute('data-act')).toBe('sit')
  expect(host.querySelector('.play-recall-bubble')!.textContent).toContain('for a hint')
  expect(acts).toEqual([])
  expect(host.querySelector('.play-recall-record')!.textContent).toBe('Saved')
  // 다시 고른 답은 보내지 않는다. 맞히면 그 낱말을 흉내 내고 큰 무대의 동료도 같은 동작을 한다
  await act(async () => { choice('bed').click() })
  expect(submit).toHaveBeenCalledTimes(1)
  expect(acts).toEqual(['sit'])
  expect(host.querySelector('.play-recall-bubble')!.textContent).toContain('Bed! Sit!')
  expect(host.querySelector('.play-recall-pet')!.getAttribute('data-act')).toBe('sit')
  act(() => { vi.advanceTimersByTime(1_500) })
  expect(host.querySelector('.play-recall-pet')!.hasAttribute('data-act')).toBe(false)
})

it('기억 놀이: 기록이 거절되거나 입구가 없으면 「기억 기록」을 보이지 않고 그대로 논다', async () => {
  const submit = vi.fn(async () => { throw new Error('limit') })
  act(() => { root.render(<PlayRecallProvider childId="c" submit={submit}><PetRecallPlay growth={fading} petName="Sera" /></PlayRecallProvider>) })
  await act(async () => { choice('bed').click() })
  expect(submit).toHaveBeenCalledTimes(1)
  expect(choice('bed').hasAttribute('data-yes')).toBe(true)
  expect(host.querySelector('.play-recall-record')).toBeNull()
  // 입구 없음(체험·비로그인)
  act(() => { root.render(<PetRecallPlay key="plain" growth={fading} petName="Sera" />) })
  await act(async () => { choice('bed').click() })
  expect(host.querySelector('.play-recall-record')).toBeNull()
  expect(host.querySelector('.play-recall-note')!.textContent).toContain('Just practice. No coins here.')
})

it('기억 놀이: 날지 못하는 동료는 하늘 낱말을 높이 뛰기로 흉내 낸다', async () => {
  // bird 만 흐려졌다(cat·dog 는 기억)
  const acts: PetAction[] = []
  act(() => { root.render(<PetRecallPlay growth={{ learnedWords: ['bird', 'cat', 'dog'], knownWords: ['cat', 'dog'] }} petName="Sera" petArt="/kids/sera-1.webp" companionId="sera" onAct={action => acts.push(action)} />) })
  await act(async () => { choice('bird').click() })
  expect(acts).toEqual(['jump'])
  expect(spoken.at(-1)).toBe('Yes! Bird! Jump high!')
})

it('말해서 부르기: 보호자가 설정을 켜거나 끄면 열려 있는 재주 카드에 바로 반영한다', async () => {
  withRecognition(false)
  await renderCommands(<PetCommandPlay companionId="dragon" petName="Dragon" onAct={() => {}} />)
  const hasMic = hasTalkButton
  expect(hasMic()).toBe(false)
  // 다른 탭에서 켬(storage 이벤트)
  localStorage.setItem('everyen-play-voice-commands', 'on')
  await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: 'everyen-play-voice-commands' })) })
  expect(hasMic()).toBe(true)
  // 듣는 중에 같은 탭에서 끔(설정 변경 이벤트) — 듣기를 멈추고 버튼을 거둔다
  act(() => { button(/^Say it$/).click() })
  const rec = FakeRecognition.made[0]
  localStorage.setItem('everyen-play-voice-commands', 'off')
  act(() => { window.dispatchEvent(new Event(VOICE_COMMANDS_CHANGE_EVENT)) })
  expect(hasMic()).toBe(false)
  expect(rec.stopped).toBeGreaterThan(0)
  expect(host.querySelector('.play-command-voice')).toBeNull()
  withoutRecognition()
})
