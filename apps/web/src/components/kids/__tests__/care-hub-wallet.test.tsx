// apps/web/src/components/kids/__tests__/care-hub-wallet.test.tsx
// @vitest-environment happy-dom
// 성장 허브 한 지갑: 허브 안(HubWalletProvider shown)에서는 금화 상점·돌보기 제목이 잔액 숫자를 따로 그리지 않고 「+N」 변화만 남긴다(허브 밖은 예전 그대로).
// 돌봄 독: 새 재주 축하가 시작되면 닫혀 있던 재주 칸이 열려 축하가 실제로 보인다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CoinShop, PetCare, useCompanions } from '../PlayCompanions'
import { HubWalletProvider } from '../HubWalletContext'
import { COINS_SEEN_KEY, coinsEarned } from '@/lib/play-content/coins'
import { enqueue, finish, resetCelebrations } from '@/lib/play-content/celebrate-queue'
import type { PlayGrowth } from '@/lib/play-content/growth'

const spoken: string[] = []
vi.mock('@/lib/play-content/speak', () => ({ speakEnglish: (text: string) => { spoken.push(text) } }))
vi.mock('@/lib/play-content/sfx', () => ({ sfx: () => {}, sfxVoice: () => {} }))

const KID = 'kid-care-hub'
const growthWith = (speak: number): PlayGrowth => ({
  skills: { listen: { total: 300, today: 2, week: 20 }, speak: { total: speak, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 40, met: 60, next: 50, previous: 30 }, listening: { week: null, lastWeek: null }, daysThisWeek: 2, playDays: 20,
})

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  spoken.length = 0
  localStorage.clear()
  // 축하 차례표는 모듈 전역 — 앞 시험이 남긴 차례가 다음 시험의 축하를 막지 않게 비운다
  resetCelebrations()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount()); host.remove()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('금화 상점 — 허브 한 지갑', () => {
  const growth = growthWith(0)
  const total = coinsEarned(growth).total

  it('허브 밖에서는 상점이 자기 잔액 숫자를 그린다(예전 그대로)', () => {
    localStorage.setItem(COINS_SEEN_KEY(KID), String(total))
    act(() => root.render(<CoinShop growth={growth} childId={KID} />))
    const wallet = host.querySelector('.play-wallet')!
    expect(wallet.hasAttribute('data-hub')).toBe(false)
    expect(host.querySelector('.play-wallet-count b')!.textContent).toBe(String(total))
  })

  it('허브 안에서는 잔액 숫자를 그리지 않고, 새로 번 금화는 상점 자리에 「+N」만 남긴다 — 가격표는 그대로', () => {
    localStorage.setItem(COINS_SEEN_KEY(KID), String(total - 7))
    act(() => root.render(<HubWalletProvider shown><CoinShop growth={growth} childId={KID} /></HubWalletProvider>))
    const wallet = host.querySelector('.play-wallet')!
    expect(wallet.hasAttribute('data-hub')).toBe(true)
    expect(host.querySelector('.play-wallet-count')).toBeNull()
    // 잔액(total) 숫자가 상점 머리 어디에도 없다
    expect(wallet.textContent).not.toContain(String(total))
    expect(host.querySelector('.play-wallet-gain')!.textContent).toBe('+7')
    expect(wallet.hasAttribute('data-gain')).toBe(true)
    // 가격표는 남는다
    expect(host.querySelectorAll('.play-shop-price').length).toBeGreaterThan(0)
    // 연출이 끝나면 「+N」도 사라진다
    act(() => { vi.advanceTimersByTime(1_800) })
    expect(host.querySelector('.play-wallet-gain')).toBeNull()
  })

  it('허브가 지갑을 그리지 않으면(shown=false) 상점이 잔액을 그린다', () => {
    act(() => root.render(<HubWalletProvider shown={false}><CoinShop growth={growth} childId={KID} /></HubWalletProvider>))
    expect(host.querySelector('.play-wallet-count b')).not.toBeNull()
  })
})

function Buddy({ growth }: { growth: PlayGrowth }) {
  const companions = useCompanions(growth, KID, null)
  return <PetCare growth={growth} childId={KID} companionName={companions.active?.companion.name} />
}

describe('동료 돌보기 — 허브 한 지갑', () => {
  it('허브 밖에서는 돌보기 제목 옆에 금화가 보이고, 허브 안에서는 숨는다', () => {
    const growth = growthWith(0)
    act(() => root.render(<Buddy growth={growth} />))
    expect(host.querySelector('#play-care-title em')!.textContent).toContain('Coins')
    act(() => root.render(<HubWalletProvider shown><Buddy growth={growth} /></HubWalletProvider>))
    expect(host.querySelector('#play-care-title em')).toBeNull()
    // 간식 가격표는 그대로
    expect(host.querySelectorAll('#play-care-pane-snack .play-shop-price').length).toBeGreaterThan(0)
  })
})

describe('돌봄 독 — 새 재주 축하', () => {
  const pane = (id: string) => host.querySelector<HTMLElement>(`#play-care-pane-${id}`)!
  // 진화 축하(차례 1)가 재주 축하(차례 4)보다 먼저 서지 않게 — 이 기기에서 이미 지금 단계를 본 것으로 둔다
  beforeEach(() => { localStorage.setItem(`everyen-play-dragon:${KID}`, '9') })

  it('새 재주를 배웠으면 닫혀 있던 재주 칸이 열리고, 그 안에서 축하가 보인다', () => {
    act(() => root.render(<Buddy growth={growthWith(12)} />))
    const trick = pane('trick')
    expect(trick.hidden).toBe(false)
    const cheer = trick.querySelector<HTMLElement>('.play-trick-new')
    expect(cheer).not.toBeNull()
    expect(cheer!.hasAttribute('data-cheer')).toBe(true)
    expect(spoken.some(text => text.startsWith('New trick!'))).toBe(true)
    // 열린 칸은 하나뿐 — 재주 단추가 펼쳐진 상태
    expect(['snack', 'toy', 'wish'].every(id => pane(id).hidden)).toBe(true)
    expect(host.querySelector('.play-care-dock-btn[data-dock="trick"]')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('다른 큰 축하가 차례를 쥐고 있으면 기다렸다가, 재주 축하 차례가 오는 순간 재주 칸이 열린다', () => {
    act(() => enqueue('test-earlier-party', 0))
    act(() => root.render(<Buddy growth={growthWith(12)} />))
    // 아직 차례가 아니다 — 칸도 그대로, 축하 표시는 있지만 연출(data-cheer)·음성은 없다
    expect(pane('trick').hidden).toBe(true)
    expect(spoken.some(text => text.startsWith('New trick!'))).toBe(false)
    act(() => finish('test-earlier-party'))
    expect(pane('trick').hidden).toBe(false)
    expect(pane('trick').querySelector('.play-trick-new')!.hasAttribute('data-cheer')).toBe(true)
    expect(spoken).toContain('New trick! Spin!')
  })

  it('이미 본 재주면 축하도 없고 처음 칸(부탁 또는 간식)이 그대로 열린다', () => {
    act(() => root.render(<Buddy growth={growthWith(12)} />))
    act(() => { vi.advanceTimersByTime(3_000) })
    act(() => root.unmount())
    root = createRoot(host)
    spoken.length = 0
    act(() => root.render(<Buddy growth={growthWith(12)} />))
    expect(pane('trick').hidden).toBe(true)
    expect(host.querySelector('.play-trick-new')).toBeNull()
    expect(spoken.some(text => text.startsWith('New trick!'))).toBe(false)
  })
})
