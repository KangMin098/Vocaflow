// apps/web/src/components/kids/__tests__/play-market.test.tsx
// @vitest-environment happy-dom
// 장터 한 곳 상점: 주문서 납품(틀려도 벌칙 없음) · 가판대 바로 사기 · 상점 바로가기 이벤트 · 장부 식 = 지갑
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayMarket } from '../PlayMarket'
import { GrowthTabs } from '../PlayGrowthTree'
import { EMPTY_GARDEN, SEEDS, type SeedId } from '@/lib/play-content/garden'
import { GROWTH_TAB_EVENT, owlOrder } from '@/lib/play-content/market'
import { dayNumber } from '@/lib/play-content/pet-care'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
const KID = 'kid-market'

const growth: PlayGrowth = {
  skills: { listen: { total: 300, today: 2, week: 20 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 40, met: 60, next: 50, previous: 30 }, listening: { week: null, lastWeek: null }, daysThisWeek: 2, playDays: 20,
}

/** 꽃 주문(2송이 이상)이 나오는 날을 찾는다 — 시계는 이 날 정오로 고정 */
function flowerDate(): Date {
  for (let i = 0; i < 400; i++) {
    const date = new Date(2026, 11, 12 + i, 12)
    const order = owlOrder(dayNumber(date))
    if (order.kind === 'flower' && order.count >= 2) return date
  }
  throw new Error('no flower day')
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(flowerDate())
  localStorage.clear()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  vi.useRealTimers()
})

const wallet = () => Number(host.querySelector('.play-market-wallet b')?.textContent)
const click = async (el: Element | null | undefined) => { if (!el) throw new Error('missing'); await act(async () => (el as HTMLElement).click()) }
const pickButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('.play-market-order .play-market-pick')].find(b => b.textContent?.includes(label))

describe('부엉이 장터 — 한 곳 상점', () => {
  it('주문서: 틀리면 다시 고르고, 맞게 납품하면 금화가 늘고 하루에 한 번만', async () => {
    const order = owlOrder(dayNumber(new Date()))
    const seed = order.seed as SeedId
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: Array(3).fill(seed) }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(host.querySelector('.play-market-order-en')?.textContent).toBe(order.english)
    const before = wallet()
    const other = SEEDS.find(item => item.id !== seed)!
    await click(pickButton(other.flower))
    await click([...host.querySelectorAll('.play-market-pick-n')].find(b => b.textContent === String(order.count)))
    await click(host.querySelector('.play-market-order .play-market-btn-main'))
    expect(host.querySelector('.play-market-order-try')?.textContent).toContain('다시 들어 봐요')
    expect(wallet()).toBe(before)
    await click(pickButton(SEEDS.find(item => item.id === seed)!.flower))
    await click(host.querySelector('.play-market-order .play-market-btn-main'))
    expect(host.querySelector('.play-market-order[data-done]')).not.toBeNull()
    expect(host.querySelector('.play-market-order-done')?.textContent).toContain(order.korean)
    expect(wallet()).toBe(before + order.reward)
  })

  it('가판대 물건을 바로 사면 동료 상점과 같은 보관함에 들어가고 잔액이 준다', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const before = wallet()
    const buy = host.querySelector<HTMLButtonElement>('.play-market-stall .play-market-btn-main')!
    expect(buy.disabled).toBe(false)
    const price = Number(host.querySelector('.play-market-stall-info .play-market-price')?.textContent?.replace(/\D/g, ''))
    await click(buy)
    expect(JSON.parse(localStorage.getItem(`everyen-play-bought:${KID}`) ?? '[]')).toHaveLength(1)
    expect(wallet()).toBe(before - price)
    expect(host.querySelector('.play-market-got')?.textContent).toContain('샀어요')
  })

  it('상점 바로가기는 성장 허브에 탭을 바꿔 달라고 알린다(원화 아이콘 포함)', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const seen: unknown[] = []
    const listen = (event: Event) => seen.push((event as CustomEvent).detail)
    window.addEventListener(GROWTH_TAB_EVENT, listen)
    const cards = [...host.querySelectorAll('.play-market-shop')]
    expect(cards).toHaveLength(3)
    expect(cards.every(card => card.querySelector('img'))).toBe(true)
    for (const card of cards) await click(card)
    window.removeEventListener(GROWTH_TAB_EVENT, listen)
    expect(seen).toEqual(['buddy', 'home', 'garden'])
  })

  it('장부 식: 들어온 − 쓴 = 지금 금화(지갑과 같다), 0 줄 없음', async () => {
    localStorage.setItem(`everyen-play-care:${KID}`, JSON.stringify([{ item: 'cookie', day: dayNumber(new Date()) - 30 }]))
    localStorage.setItem(`everyen-play-home:${KID}`, JSON.stringify({ owned: ['sun-rug'], placed: {} }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const nums = [...host.querySelectorAll('.play-market-sum b')].map(b => Number(b.textContent))
    expect(nums[0] - nums[1]).toBe(nums[2])
    expect(nums[2]).toBe(wallet())
    const amounts = [...host.querySelectorAll('.play-market-ledger-row .play-market-price')].map(el => el.textContent ?? '')
    expect(amounts.some(text => /[-+]0금화$/.test(text))).toBe(false)
    expect(host.textContent).toContain('지난주까지 돌봄')
  })

  it('성장 허브 탭은 바로가기 이벤트를 받아 그 탭으로 옮긴다(모르는 탭은 무시)', async () => {
    const panels = { buddy: <p>동료 패널</p>, home: <p>집 패널</p>, garden: <p>정원 패널</p>, market: <p>시장 패널</p>, trip: <p>탐험 패널</p>, museum: <p>박물관 패널</p>, event: <p>이벤트 패널</p> }
    await act(async () => root.render(<GrowthTabs childId={KID} panels={panels} />))
    await act(async () => { window.dispatchEvent(new CustomEvent(GROWTH_TAB_EVENT, { detail: 'garden' })) })
    expect(host.querySelector('#play-growth-tab-garden')?.getAttribute('aria-selected')).toBe('true')
    expect(host.textContent).toContain('정원 패널')
    await act(async () => { window.dispatchEvent(new CustomEvent(GROWTH_TAB_EVENT, { detail: 'nope' })) })
    expect(host.textContent).toContain('정원 패널')
  })
})
