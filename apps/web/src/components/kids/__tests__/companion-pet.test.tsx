// apps/web/src/components/kids/__tests__/companion-pet.test.tsx
// @vitest-environment happy-dom
// 동료 손맛: 문질러 쓰다듬기(머리·몸 · 눈 감기 → 하트 → 뒹굴기 · 탭은 한 번 반응 · 키보드 Enter 반복),
// 혼자 사는 동료(조용하면 8~12초마다 정해진 차례로 자발 행동 · 만지면 멈춤), 돌봄 독(무대 바로 아래 간식·장난감·재주·부탁)
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CompanionPet, PetCare, useCompanions } from '../PlayCompanions'
import { COMPANIONS, companionState } from '@/lib/play-content/companions'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { IDLE_ACT_MS, IDLE_TALK, STROKE_HOLD_MS, STROKE_PHRASES, TOY_GAMES } from '@/lib/play-content/pet-play'

const spoken: string[] = []
vi.mock('@/lib/play-content/speak', () => ({ speakEnglish: (text: string) => { spoken.push(text) } }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {}, sfxVoice: () => {} }))

const KID = 'kid-companion-pet'
const growth: PlayGrowth = {
  skills: { listen: { total: 300, today: 2, week: 20 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 40, met: 60, next: 50, previous: 30 }, listening: { week: null, lastWeek: null }, daysThisWeek: 2, playDays: 20,
}
const lumi = companionState(COMPANIONS.find(companion => companion.id === 'lumi')!, growth, null)

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  spoken.length = 0
  localStorage.clear()
  // 동료 칸 200×200 — 포인터 좌표를 칸 비율로 바꿀 수 있게
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200, x: 0, y: 0, toJSON: () => ({}) } as DOMRect)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount()); host.remove()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const pet = () => host.querySelector<HTMLButtonElement>('.play-companion-pet')!
const pointer = (type: string, x: number, y: number) => act(() => { pet().dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', button: 0 })) })
const clickWith = (detail: number) => act(() => { pet().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })) })
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
/** y 높이(px)에서 좌우로 moves 번 문지르기(한 번 = 칸 너비의 0.6). 손은 떼지 않는다 */
function rub(y: number, moves: number) {
  pointer('pointerdown', 40, y)
  for (let index = 1; index <= moves; index++) pointer('pointermove', index % 2 === 1 ? 160 : 40, y)
}
const say = () => host.querySelector('.play-companion-say')?.querySelector('b')?.textContent ?? null

describe('문질러 쓰다듬기', () => {
  it('머리를 계속 문지르면 눈 감기 → 하트 → 뒹굴기로 반응이 오르고, 손을 떼면 잠시 뒤 멈춘다', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} />))
    rub(30, 1)
    expect(pet().dataset.stroke).toBe('head')
    expect(pet().dataset.strokeLevel).toBe('1')
    expect(host.querySelector('.play-stroke-eyes')).not.toBeNull()
    expect(host.querySelector('.play-stroke-hearts')).toBeNull()
    expect(say()).toBe(STROKE_PHRASES.head[1].en)
    pointer('pointermove', 40, 30)
    expect(pet().dataset.strokeLevel).toBe('2')
    expect(host.querySelector('.play-stroke-hearts')).not.toBeNull()
    pointer('pointermove', 160, 30)
    expect(pet().dataset.strokeLevel).toBe('3')
    expect(say()).toBe(STROKE_PHRASES.head[3].en)
    expect(spoken).toContain(STROKE_PHRASES.head[3].en)
    // 문지르는 동안은 반응이 유지된다
    advance(STROKE_HOLD_MS * 2)
    expect(pet().dataset.strokeLevel).toBe('3')
    pointer('pointerup', 40, 30)
    clickWith(1)
    // 문지른 뒤 손을 떼며 생긴 click 은 탭(한 번 반응)으로 세지 않는다
    expect(pet().dataset.pet).toBeUndefined()
    advance(STROKE_HOLD_MS)
    expect(pet().dataset.stroke).toBeUndefined()
  })

  it('몸(아래쪽)을 문지르면 머리와 다른 반응을 한다', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} />))
    rub(160, 1)
    expect(pet().dataset.stroke).toBe('body')
    expect(say()).toBe(STROKE_PHRASES.body[1].en)
    expect(STROKE_PHRASES.body[1].en).not.toBe(STROKE_PHRASES.head[1].en)
  })

  it('동료 위에서 주로 위아래로 끌면 화면 스크롤로 양보하고 쓰다듬기·탭이 되지 않는다(패드 스크롤)', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} />))
    pointer('pointerdown', 100, 40)
    pointer('pointermove', 106, 80)
    pointer('pointermove', 112, 140)
    // 방향이 세로로 정해진 뒤 옆으로 움직여도 쓰다듬기로 바뀌지 않는다
    pointer('pointermove', 30, 150)
    pointer('pointermove', 170, 150)
    expect(pet().dataset.stroke).toBeUndefined()
    expect(pet().dataset.rubbing).toBeUndefined()
    pointer('pointerup', 170, 150)
    clickWith(1)
    expect(pet().dataset.pet).toBeUndefined()
  })

  it('탭은 지금처럼 한 번 반응(쓰다듬기 단계 없음)', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} />))
    pointer('pointerdown', 100, 40)
    pointer('pointermove', 104, 42)
    pointer('pointerup', 104, 42)
    clickWith(1)
    expect(pet().dataset.pet).toBe('1')
    expect(pet().dataset.stroke).toBeUndefined()
    expect(host.querySelector('.play-dragon-hearts')).not.toBeNull()
  })

  it('키보드는 Enter 반복: 첫 번은 탭 반응, 이어 누를수록 눈 감기 → 하트 → 뒹굴기', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} />))
    clickWith(0)
    expect(pet().dataset.pet).toBe('1')
    expect(pet().dataset.stroke).toBeUndefined()
    clickWith(0)
    expect(pet().dataset.stroke).toBe('head')
    expect(pet().dataset.strokeLevel).toBe('1')
    clickWith(0)
    expect(pet().dataset.strokeLevel).toBe('2')
    for (let index = 0; index < 3; index++) clickWith(0)
    expect(pet().dataset.strokeLevel).toBe('3')
    // 멈추면 잠시 뒤 끝나고, 다시 누르면 처음(탭)부터
    advance(STROKE_HOLD_MS)
    expect(pet().dataset.stroke).toBeUndefined()
    advance(2_000)
    clickWith(0)
    expect(pet().dataset.stroke).toBeUndefined()
  })
})

describe('혼자 사는 동료', () => {
  it('조용하면 8초 · 10초 · 12초 뒤 차례대로 가진 장난감 놀기 → 배운 재주 연습 → 영어 혼잣말', () => {
    localStorage.setItem(`everyen-play-care:${KID}`, JSON.stringify([{ item: 'yarn', day: 1 }]))
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} idle />))
    advance(7_999)
    expect(pet().dataset.idle).toBeUndefined()
    advance(1)
    expect(pet().dataset.idle).toBe('toy')
    expect(host.querySelector('.play-idle-toy')?.getAttribute('data-toy')).toBe('yarn')
    expect(say()).toBe(TOY_GAMES.yarn.cheer.en)
    advance(IDLE_ACT_MS)
    expect(pet().dataset.idle).toBeUndefined()
    advance(9_999)
    expect(pet().dataset.idle).toBeUndefined()
    advance(1)
    expect(pet().dataset.idle).toBe('trick')
    expect(pet().dataset.idleAct).toBe('sit')
    expect(say()).toBe('Sit!')
    advance(IDLE_ACT_MS)
    expect(pet().dataset.idle).toBeUndefined()
    advance(12_000)
    expect(pet().dataset.idle).toBe('talk')
    expect(say()).toBe(IDLE_TALK[0].en)
    // 혼잣말은 화면 읽기 알림을 내지 않는다
    expect(host.querySelector('.play-idle-say')?.getAttribute('role')).toBeNull()
  })

  it('아이가 만지면 바로 멈추고 처음부터 다시 조용히 기다린다', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} idle />))
    advance(8_000)
    expect(pet().dataset.idle).toBe('trick')
    pointer('pointerdown', 100, 100)
    expect(pet().dataset.idle).toBeUndefined()
    expect(host.querySelector('.play-idle-say')).toBeNull()
    pointer('pointerup', 100, 100)
    advance(9_999)
    expect(pet().dataset.idle).toBeUndefined()
    advance(1)
    expect(pet().dataset.idle).toBeTruthy()
  })

  it('idle 을 켜지 않으면(성장 허브 둥지) 혼자 움직이지 않는다', () => {
    act(() => root.render(<CompanionPet state={lumi} childId={KID} equipped={[]} growth={growth} />))
    advance(40_000)
    expect(pet().dataset.idle).toBeUndefined()
  })
})

describe('돌봄 독', () => {
  function Buddy() {
    const companions = useCompanions(growth, KID, null)
    return <PetCare growth={growth} childId={KID} companionName={companions.active?.companion.name} />
  }
  const dock = () => host.querySelector('.play-care-dock')!
  const DOCK_EN: Record<string, string> = { 간식: 'Snacks', 장난감: 'Toys', 재주: 'Tricks', 부탁: 'Wish' }
  const dockButton = (label: string) => [...dock().querySelectorAll<HTMLButtonElement>('button')].find(button => button.querySelector('b [lang="en"]')?.textContent === DOCK_EN[label])!
  const pane = (id: string) => host.querySelector<HTMLElement>(`#play-care-pane-${id}`)!
  const open = () => ['snack', 'toy', 'trick', 'wish'].filter(id => !pane(id).hidden)

  it('무대 바로 아래에 간식 · 장난감 · 재주 · 부탁 큰 단추 넷이 있고, 누르면 그 칸이 바로 아래에 열린다', () => {
    act(() => root.render(<Buddy />))
    const stage = host.querySelector('.play-buddy-stage')
    expect(stage).not.toBeNull()
    expect(stage!.nextElementSibling).toBe(dock())
    expect([...dock().querySelectorAll('button b')].map(b => b.querySelector('.kids-sr'))).toEqual([null, null, null, null]) // 화면 읽기도 영어(검수 08)
    expect([...dock().querySelectorAll('button b [lang="en"]')].map(b => b.textContent)).toEqual(['Snacks', 'Toys', 'Tricks', 'Wish'])
    // 처음에는 오늘의 부탁이 열려 있다
    expect(open()).toEqual(['wish'])
    expect(dockButton('부탁').getAttribute('aria-expanded')).toBe('true')
    expect(pane('wish').querySelector('.play-wish')).not.toBeNull()

    act(() => dockButton('간식').click())
    expect(open()).toEqual(['snack'])
    expect(dockButton('간식').getAttribute('aria-controls')).toBe('play-care-pane-snack')
    expect(dockButton('간식').getAttribute('aria-expanded')).toBe('true')
    expect(dockButton('부탁').getAttribute('aria-expanded')).toBe('false')
    expect(pane('snack').querySelectorAll('.play-care-list button')).toHaveLength(4)
    expect(pane('snack').textContent).toContain('Star cookie')

    act(() => dockButton('장난감').click())
    expect(open()).toEqual(['toy'])
    expect(pane('toy').querySelector('.play-toy-shelf')).not.toBeNull()
    expect(pane('toy').querySelectorAll('.play-care-list button')).toHaveLength(4)

    act(() => dockButton('재주').click())
    expect(open()).toEqual(['trick'])
    expect(pane('trick').textContent).toContain('Sit!')

    // 열린 단추를 다시 누르면 닫힌다
    act(() => dockButton('재주').click())
    expect(open()).toEqual([])
  })

  it('독 단추는 모두 44px 이상 큰 단추(최소 높이 92px 규칙)이고 보이는 글자 이름을 가진다', () => {
    act(() => root.render(<Buddy />))
    for (const button of dock().querySelectorAll('button')) {
      expect(button.className).toContain('play-care-dock-btn')
      expect(button.querySelector('b')?.textContent?.length).toBeGreaterThan(0)
    }
  })
})
