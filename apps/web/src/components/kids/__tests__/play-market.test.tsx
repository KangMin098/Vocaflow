// apps/web/src/components/kids/__tests__/play-market.test.tsx
// @vitest-environment happy-dom
// 장터 한 곳 상점: 주문서 납품(사흘짜리 큰 주문 + 쉬운 주문 · 틀려도 벌칙 없음) · 가판대 바로 사기 · 상점 바로가기 이벤트 ·
// 저금 목표 두 칸(예전 찜·꿈 이전) · 장부 맨 위 요약 · 장부 식 = 지갑
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayMarket } from '../PlayMarket'
import { GrowthTabs } from '../PlayGrowthTree'
import { HubWalletProvider } from '../HubWalletContext'
import { EMPTY_GARDEN, flowerSellPrice, SEEDS, type SeedId } from '@/lib/play-content/garden'
import { EASY_ORDER_BONUS, easyOrder, GROWTH_TAB_EVENT, orderWindowStart, owlOrder, souvenirChoices, souvenirKind, type HeldSouvenir } from '@/lib/play-content/market'
import { SOUVENIR_PRICE } from '@/lib/play-content/expedition'
import { dayNumber } from '@/lib/play-content/pet-care'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
const KID = 'kid-market'

const growth: PlayGrowth = {
  skills: { listen: { total: 300, today: 2, week: 20 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 40, met: 60, next: 50, previous: 30 }, listening: { week: null, lastWeek: null }, daysThisWeek: 2, playDays: 20,
}

/** 큰 주문이 꽃 2송이 이상이고 사흘 묶음의 첫날인 날을 찾는다 — 시계는 이 날 정오로 고정 */
function flowerDate(): Date {
  for (let i = 0; i < 400; i++) {
    const date = new Date(2026, 11, 12 + i, 12)
    const day = dayNumber(date)
    const order = owlOrder(day)
    if (order.kind === 'flower' && order.count >= 2 && orderWindowStart(day) === day) return date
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
const card = (slot: 'main' | 'easy') => host.querySelector(`.play-market-order[data-slot="${slot}"]`)
/** 주문 고르기 칩은 그림만 보인다(64차) — 영어 이름은 화면 읽기 이름(aria-label)에 */
const pickButton = (slot: 'main' | 'easy', label: string) => [...(card(slot)?.querySelectorAll<HTMLButtonElement>('.play-market-pick') ?? [])].find(b => b.getAttribute('aria-label')?.split(',')[0] === label || b.textContent === label)
const countButton = (slot: 'main' | 'easy', n: number) => [...(card(slot)?.querySelectorAll('.play-market-pick-n') ?? [])].find(b => b.textContent === String(n))
const en = (item: { en: string }) => item.en.replace(/^an? /, '')
const saved = () => JSON.parse(localStorage.getItem(`everyen-play-market:${KID}`) ?? 'null')

describe('부엉이 장터 — 한 곳 상점', () => {
  it('큰 주문: 사흘 동안 받고, 틀리면 다시 고르고, 맞게 납품하면 금화가 늘고 묶음에 한 번만', async () => {
    const order = owlOrder(dayNumber(new Date()))
    const seed = order.seed as SeedId
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: Array(3).fill(seed) }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(card('main')?.querySelector('.play-market-order-en')?.textContent).toBe(order.english)
    expect(card('main')?.querySelector('.play-market-order-days')).toBeNull() // 남은 날은 보이지 않는다(검수 06)
    const before = wallet()
    // 아직 고르지 않으면 납품하기는 눌리지 않고, 무엇을 고르면 되는지 글로 알려 준다
    const submit = card('main')!.querySelector<HTMLButtonElement>('.play-market-btn-main')!
    expect(submit.disabled).toBe(true)
    const need = document.getElementById(submit.getAttribute('aria-describedby') ?? '')
    expect(need?.textContent).toContain('Pick a')
    const other = SEEDS.find(item => item.id !== seed)!
    await click(pickButton('main', other.english))
    await click(countButton('main', order.count))
    await click(card('main')?.querySelector('.play-market-btn-main'))
    expect(card('main')?.querySelector('.play-market-order-try')?.textContent).toContain('Listen again')
    expect(wallet()).toBe(before)
    await click(pickButton('main', SEEDS.find(item => item.id === seed)!.english))
    await click(card('main')?.querySelector('.play-market-btn-main'))
    expect(card('main')?.hasAttribute('data-done')).toBe(true)
    expect(card('main')?.querySelector('.play-market-order-done')?.textContent).toContain(order.english)
    expect(card('main')?.querySelector('.play-market-order-done')?.textContent).toContain('A new order will come.') // 남은 날은 세지 않는다(검수 06)
    expect(wallet()).toBe(before + order.reward)
    expect(saved().orders).toEqual([{ day: order.day, slot: 'main', seed, count: order.count }])
  })

  it('쉬운 주문: 지금 가진 꽃으로 바로 채울 수 있고, 큰 주문과 따로 한 번 받는다', async () => {
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: ['rose'] }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(card('easy')?.querySelector('.play-market-order-en')?.textContent).toMatch(/rose/)
    const before = wallet()
    await click(pickButton('easy', 'rose'))
    await click(countButton('easy', 1))
    await click(card('easy')?.querySelector('.play-market-btn-main'))
    expect(card('easy')?.hasAttribute('data-done')).toBe(true)
    expect(card('easy')?.querySelector('.play-market-order-done')?.textContent).toContain('Delivered!')
    expect(wallet()).toBe(before + flowerSellPrice('rose') + EASY_ORDER_BONUS)
    expect(card('main')?.hasAttribute('data-done')).toBe(false)
  })

  it('가진 것이 없으면 쉬운 주문 대신 무엇을 하면 오는지 알려 준다', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(card('easy')?.textContent).toContain('easy order comes')
    expect(card('easy')?.querySelector('.play-market-order-en')).toBeNull()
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
    expect(host.querySelector('.play-market-got')?.textContent).toContain('is yours')
  })

  it('상점 바로가기는 성장 허브에 탭을 바꿔 달라고 알린다(원화 아이콘 포함)', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const seen: unknown[] = []
    const listen = (event: Event) => seen.push((event as CustomEvent).detail)
    window.addEventListener(GROWTH_TAB_EVENT, listen)
    const cards = [...host.querySelectorAll('.play-market-shop')]
    expect(cards).toHaveLength(3)
    expect(cards.every(entry => entry.querySelector('img'))).toBe(true)
    for (const entry of cards) await click(entry)
    window.removeEventListener(GROWTH_TAB_EVENT, listen)
    expect(seen).toEqual(['buddy', 'home', 'garden'])
  })

  it('저금 목표: 예전 찜·꿈을 작은·큰 두 칸으로 옮기고, 같은 물건이 두 칸에 나오지 않는다', async () => {
    localStorage.setItem(`everyen-play-market:${KID}`, JSON.stringify({ soldFlowers: {}, soldSouvenirs: [], gifts: [], wish: 'flower-pot', dream: 'treasure' }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(host.textContent).not.toContain('찜한 물건')
    expect(host.textContent).not.toContain('꿈의 목표')
    const small = host.querySelector('.play-market-goal[data-slot="small"]')!
    const big = host.querySelector('.play-market-goal[data-slot="big"]')!
    expect(small.querySelector('.play-market-goal-info b')?.textContent).toBe('Flower pot')
    expect(big.querySelector('.play-market-goal-info b')?.textContent).toBe('Jewel box')
    // 칸마다 진척 막대 + 약 N일
    for (const slot of [small, big]) {
      expect(slot.querySelector('[role="progressbar"]')).not.toBeNull()
      expect(slot.querySelector('.play-market-goal-info .play-market-note')?.textContent).toMatch(/^(Ready!|Play to get coins)$/) // 모자란 금화 · 걸릴 날은 말하지 않는다(검수 07)
    }
    const names = (el: Element) => [...el.querySelectorAll('.play-market-chips .play-market-btn .break-keep')].map(span => span.textContent)
    expect(names(small).filter(name => names(big).includes(name))).toEqual([])
    expect(small.textContent).not.toContain('Jewel box')
    // 큰 목표 풀기 → 저장값이 새 모양(goals)으로 바뀐다
    await click([...big.querySelectorAll('button')].find(b => b.textContent === 'Unpin'))
    expect(saved().goals).toEqual({ small: 'flower-pot', big: null })
  })

  it('저금 목표: 금화가 많아도(모두 살 수 있어도) 두 칸 모두 아직 못 산 가장 가까운 것을 추천한다', async () => {
    const rich: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 100_000, today: 0, week: 0 } } }
    await act(async () => root.render(<PlayMarket growth={rich} childId={KID} />))
    const slots = [...host.querySelectorAll('.play-market-goal')]
    expect(slots).toHaveLength(2)
    for (const slot of slots) {
      expect(slot.querySelector('.play-market-suggest')?.textContent).toContain('Ready now!')
      expect(slot.querySelector('.play-market-goal-info b')?.textContent).toBeTruthy()
      expect(slot.textContent).not.toContain('추천은 없어요')
      expect(slot.textContent).not.toContain('모두 모았어요')
    }
  })

  it('저금 목표: 중후반(금화 464)에도 두 칸 모두 추천이 있고, 배움 가게 상품도 목표로 정한다', async () => {
    // 놀이 464 · 낱말 0 · 논 날 0 → 금화 464
    const mid: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 464, today: 0, week: 0 } }, words: { known: 0, met: 0, next: 10, previous: 0 }, playDays: 0, daysThisWeek: 0 }
    await act(async () => root.render(<PlayMarket growth={mid} childId={KID} />))
    expect(wallet()).toBe(464)
    for (const slot of host.querySelectorAll('.play-market-goal')) {
      expect(slot.querySelector('.play-market-suggest')).not.toBeNull()
      expect([...slot.querySelectorAll('button')].some(button => button.textContent === 'Pick this')).toBe(true)
    }
    // 배움 가게 다음 상품은 목표로 정할 수 있다(값에 맞는 칸으로)
    await click([...host.querySelectorAll('.play-market-learn-card[data-kind="lesson"] button')].find(button => button.textContent === 'Pin'))
    expect(saved().goals).toEqual({ small: 'lesson-1', big: null })
  })

  it('배움 가게: 그림책 한 쪽을 열면 지갑에서 값이 빠지고, 영어를 듣고 뜻을 눌러 본다 · 장부 식이 맞는다', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const shop = host.querySelector('.play-market-learn')!
    const page = shop.querySelector('.play-market-learn-card[data-kind="page"]')!
    expect(page.textContent).toContain('Next: Story page 1')
    // 열기 전에는 영어 문장이 보이지 않는다(산 것만 읽는다)
    expect(page.querySelector('.play-market-good-en')).toBeNull()
    const before = wallet()
    await click(page.querySelector('.play-market-btn-main'))
    expect(wallet()).toBe(before - 40)
    expect(saved().goods).toEqual(['story-1'])
    const line = host.querySelector('.play-market-learn-card[data-kind="page"] .play-market-good-line')!
    expect(line.querySelector('.play-market-good-en')?.textContent).toBe('Owl opens a little market.')
    expect(line.querySelector('[lang="en"]')).not.toBeNull()
    expect(host.querySelector('.play-market-learn-card[data-kind="page"]')?.textContent).toContain('Next: Story page 2')
    expect(host.querySelector('.play-market-got')?.textContent).toContain('Story page 1')
    // 아이 화면: 한국어 뜻 단추가 없다(64차)
    expect([...line.querySelectorAll('button')].some(b => b.textContent === 'Meaning')).toBe(false)
    expect(line.textContent).not.toContain('부엉이가 작은 장터를 열어요.')
    const nums = [...host.querySelectorAll('.play-market-sum b')].map(b => Number(b.textContent))
    expect(nums[0] - nums[1]).toBe(nums[2])
    expect(nums[2]).toBe(wallet())
    expect(host.textContent).toContain('Learning shop')
  })

  it('배움 가게: 금화가 모자라면 열지 않고 몇 개 더인지 보여 준다', async () => {
    const poor: PlayGrowth = { ...growth, skills: { ...growth.skills, listen: { total: 5, today: 0, week: 0 } }, words: { known: 0, met: 0, next: 10, previous: 0 }, playDays: 0, daysThisWeek: 0 }
    await act(async () => root.render(<PlayMarket growth={poor} childId={KID} />))
    const buy = host.querySelector<HTMLButtonElement>('.play-market-learn-card[data-kind="page"] .play-market-btn-main')!
    expect(buy.disabled).toBe(true)
    expect(buy.textContent).not.toMatch(/\d+개 더|more/) // 모자란 수는 보이지 않는다(검수 07)
    expect(localStorage.getItem(`everyen-play-market:${KID}`)).toBeNull()
  })

  it('정원·탐험 가기 단추는 화면에 한 번씩만 나온다(가진 것이 없을 때)', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const labels = [...host.querySelectorAll('button')].map(b => b.textContent)
    expect(labels.filter(text => text === 'Garden')).toHaveLength(1)
    expect(labels.filter(text => text === 'Trip')).toHaveLength(1)
  })

  it('장부 맨 위: 이번 주 가장 많이 번 곳과 학습 행동으로 번 몫을 장부 값으로 보여 준다', async () => {
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const head = host.querySelector('.play-market-ledger .play-market-headline')
    // 이번 주 놀이 20 · 논 날 2일(×2 = 4) → 놀이
    expect(head?.querySelector('.play-market-headline-top')?.textContent).toContain('Top this week: Play')
    expect(head?.querySelector('.play-market-headline-top')?.textContent).toContain('+20')
    // 학습 행동 = 놀이 300 + 논 날 20×2 + 낱말 40
    expect(head?.querySelector('.play-market-learnbar')?.getAttribute('aria-label')).toContain('380 of')
    expect(host.querySelector('.play-market-ledger')?.firstElementChild?.nextElementSibling).toBe(head)
  })

  it('장부 식: 들어온 − 쓴 = 지금 금화(지갑과 같다), 0 줄 없음', async () => {
    localStorage.setItem(`everyen-play-care:${KID}`, JSON.stringify([{ item: 'cookie', day: dayNumber(new Date()) - 30 }]))
    localStorage.setItem(`everyen-play-home:${KID}`, JSON.stringify({ owned: ['sun-rug'], placed: {} }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const nums = [...host.querySelectorAll('.play-market-sum b')].map(b => Number(b.textContent))
    expect(nums[0] - nums[1]).toBe(nums[2])
    expect(nums[2]).toBe(wallet())
    const amounts = [...host.querySelectorAll('.play-market-ledger-row .play-market-price')].map(el => el.textContent ?? '')
    expect(amounts.some(text => /[-+]0 coins$/.test(text))).toBe(false)
    expect(host.textContent).toContain('Buddy care before')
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

describe('Round 8 (6) — 장터를 열면 이미 번 수입을 장부에 고정한다', () => {
  it('옛 판매 기록을 지금 꽃병으로 고정하고, 뒤에 꽃병이 줄어도 지갑이 줄지 않는다', async () => {
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: ['tulip', 'tulip', 'tulip'] }))
    localStorage.setItem(`everyen-play-market:${KID}`, JSON.stringify({ soldFlowers: { tulip: 2 }, soldSouvenirs: [], gifts: [], goals: { small: null, big: null } }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(saved().keptSold).toEqual({ tulip: 2 })
    const before = wallet()
    await act(async () => root.unmount())
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: [] }))
    root = createRoot(host)
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(wallet()).toBe(before)
    expect(flowerSellPrice('tulip')).toBeGreaterThan(0)
  })
})

describe('Round 9 (2) — 기념품 주문은 가진 기념품을 영어 이름으로 부른다', () => {
  /** 큰 주문이 기념품 주문이고 사흘 묶음의 첫날인 날 */
  function souvenirDate(): Date {
    for (let i = 0; i < 600; i++) {
      const date = new Date(2026, 11, 12 + i, 12)
      const day = dayNumber(date)
      if (owlOrder(day).kind === 'souvenir' && orderWindowStart(day) === day) return date
    }
    throw new Error('no souvenir day')
  }
  const NONE = Object.fromEntries(SEEDS.map(seed => [seed.id, 0])) as Record<SeedId, number>
  const held: HeldSouvenir[] = [{ n: 1, id: 'sound-shell' }, { n: 2, id: 'tiny-key' }]

  it("다른 기념품을 내면 다시 듣기(금화 그대로), 이름·수를 맞게 고르면 납품 — 큰·쉬운 주문 문장이 다르다", async () => {
    vi.setSystemTime(souvenirDate())
    const album = [
      { place: 'sound-beach', companionId: 'c', souvenir: '소리 조개껍데기', souvenirId: 'sound-shell', en: 'a', ko: 'a', n: 1 },
      { place: 'story-castle', companionId: 'c', souvenir: '작은 열쇠', souvenirId: 'tiny-key', en: 'b', ko: 'b', n: 2 },
    ]
    localStorage.setItem(`everyen-play-trip:${KID}`, JSON.stringify({ trip: null, album }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const day = dayNumber(new Date())
    const order = owlOrder(day, held)
    const easy = easyOrder(day, NONE, held)!
    expect(order.kind).toBe('souvenir')
    expect(card('main')?.querySelector('.play-market-order-en')?.textContent).toBe(order.english)
    expect(card('easy')?.querySelector('.play-market-order-en')?.textContent).toBe(easy.english)
    expect(order.english).toMatch(/\b(One|one)\b/)
    expect(easy.english).not.toMatch(/\b(one|two|One|Two)\b/)
    expect(easy.souvenirId).not.toBe(order.souvenirId)
    // 보기는 그림 + 한국어 이름(영어 이름은 주문 문장에만) — 가진 두 종류 + 안 가진 다른 기념품 하나가 섞인다(가진 수는 보기에 없다)
    const chips = card('main')!.querySelectorAll('.play-market-pick-souvenir')
    expect(chips).toHaveLength(souvenirChoices(order, held).length)
    expect(chips.length).toBeGreaterThanOrEqual(3)
    expect([...chips].every(chip => chip.querySelector('svg'))).toBe(true)
    expect([...chips].some(chip => /\d개/.test(chip.textContent ?? ''))).toBe(false)
    const right = souvenirKind(order.souvenirId)!
    const wrong = souvenirKind(held.find(item => item.id !== order.souvenirId)!.id)!
    const decoy = souvenirKind(souvenirChoices(order, held).find(choice => choice.first === null)!.id)!
    expect(card('main')?.querySelector('.play-market-order-souvenirs')?.textContent).not.toContain(right.en.replace(/^(a|an) /, ''))
    const before = wallet()
    // 안 가진 기념품을 고르면 다시 듣기(저장·금화 그대로)
    await click(pickButton('main', en(decoy)))
    await click(countButton('main', 1))
    await click(card('main')?.querySelector('.play-market-btn-main'))
    expect(card('main')?.querySelector('.play-market-order-try')?.textContent).toContain('Listen again')
    expect(card('main')?.querySelector('[data-missed]')?.getAttribute('aria-label')).toBe(en(decoy))
    expect(saved()?.orders ?? []).toEqual([])
    expect(wallet()).toBe(before)
    await click(pickButton('main', en(wrong)))
    await click(countButton('main', 1))
    await click(card('main')?.querySelector('.play-market-btn-main'))
    expect(card('main')?.querySelector('.play-market-order-try')?.textContent).toContain('Listen again')
    expect(card('main')?.querySelector('[data-missed]')?.getAttribute('aria-label')).toBe(en(wrong))
    const replay = card('main')?.querySelector('.play-market-order-replay')
    expect(replay?.textContent).toContain('Listen again')
    await click(replay)
    expect(card('main')?.hasAttribute('data-done')).toBe(false)
    expect(wallet()).toBe(before)
    await click(pickButton('main', en(right)))
    expect(card('main')?.querySelector('.play-market-order-try')).toBeNull()
    await click(card('main')?.querySelector('.play-market-btn-main'))
    expect(card('main')?.hasAttribute('data-done')).toBe(true)
    expect(card('main')?.querySelector('.play-market-order-en')?.textContent).toBe(order.english)
    expect(wallet()).toBe(before + order.reward)
    const rightN = held.find(item => item.id === order.souvenirId)!.n
    expect(saved().orders).toEqual([{ day: order.day, slot: 'main', count: 1, souvenir: rightN, want: order.souvenirId }])
  })
})

describe('E9 — 팔기·선물 줄은 그림 + 이름 카드, 팔면 그림이 지갑 쪽으로 날아가며 받은 금화를 보인다', () => {
  const album = [
    { place: 'sound-beach', companionId: 'c', souvenir: '소리 조개껍데기', souvenirId: 'sound-shell', en: 'a', ko: 'a', n: 1 },
    { place: 'sound-beach', companionId: 'c', souvenir: '소리 조개껍데기', souvenirId: 'sound-shell', en: 'a', ko: 'a', n: 2 },
    { place: 'story-castle', companionId: 'c', souvenir: '작은 열쇠', souvenirId: 'tiny-key', en: 'b', ko: 'b', n: 3 },
  ]
  const sellCard = (name: string) => [...host.querySelectorAll('.play-market-sell .play-market-card')].find(el => el.querySelector('.play-market-card-name')?.textContent === name)

  it('꽃·기념품 카드마다 그림(SVG) · 이름 · 가진 수, 같은 기념품은 한 카드로 묶고 팔기·선물 단추는 44px 규칙의 단추다', async () => {
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: ['rose', 'rose'] }))
    localStorage.setItem(`everyen-play-trip:${KID}`, JSON.stringify({ trip: null, album }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} companionName="Lumi" />))
    const cards = [...host.querySelectorAll('.play-market-sell .play-market-card')]
    expect(cards).toHaveLength(3)
    for (const entry of cards) {
      expect(entry.querySelector('.play-market-card-art svg')).not.toBeNull()
      expect(entry.querySelector('.play-market-card-name')?.textContent).toBeTruthy()
      expect([...entry.querySelectorAll('button')].every(button => button.classList.contains('play-market-btn'))).toBe(true)
    }
    expect(sellCard('rose')?.querySelector('.play-market-card-count')?.textContent).toBe('x2')
    expect(sellCard('rose')?.textContent).toContain('Give')
    expect(sellCard('sound shell')?.querySelector('.play-market-card-count')?.textContent).toBe('x2')
    expect(sellCard('tiny key')?.querySelector('.play-market-card-count')?.textContent).toBe('x1')
    // 선물하면 꽃 그림이 톡 튀고(금화는 그대로)
    const before = wallet()
    await click([...sellCard('rose')!.querySelectorAll('button')].find(button => button.textContent?.includes('Give')))
    expect(sellCard('rose')?.querySelector('[data-cheer]')).not.toBeNull()
    expect(wallet()).toBe(before)
  })

  it('기념품을 팔면 지갑이 실제로 는 만큼(+4) 날아가는 그림과 함께 보이고, 마지막 하나를 팔면 카드가 사라진다', async () => {
    localStorage.setItem(`everyen-play-trip:${KID}`, JSON.stringify({ trip: null, album }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const before = wallet()
    expect(host.querySelector('.play-market-fly')).toBeNull()
    await click(sellCard('tiny key')?.querySelector('button'))
    expect(wallet()).toBe(before + SOUVENIR_PRICE)
    const fly = host.querySelector('.play-market-fly')
    expect(fly?.getAttribute('aria-hidden')).toBe('true')
    expect(fly?.querySelector('.play-market-fly-art svg')).not.toBeNull()
    expect(fly?.textContent).toBe(`+${SOUVENIR_PRICE}`)
    expect(sellCard('tiny key')).toBeUndefined()
    expect(saved().soldSouvenirs).toEqual([3])
    // 같은 종류 둘 중 하나를 팔면 카드는 남고 수가 준다 · 연출이 새로 시작한다
    await click(sellCard('sound shell')?.querySelector('button'))
    expect(wallet()).toBe(before + 2 * SOUVENIR_PRICE)
    expect(sellCard('sound shell')?.querySelector('.play-market-card-count')?.textContent).toBe('x1')
    expect(host.querySelectorAll('.play-market-fly')).toHaveLength(1)
    expect(host.querySelector('.play-market-greet')?.textContent).toContain(`${SOUVENIR_PRICE} coins`)
  })

  it('꽃을 팔면 그 꽃 값만큼 지갑이 늘고 같은 수를 보인다', async () => {
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: ['tulip'] }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    const before = wallet()
    await click([...sellCard('tulip')!.querySelectorAll('button')].find(button => button.textContent?.includes('Sell')))
    expect(wallet()).toBe(before + flowerSellPrice('tulip'))
    expect(host.querySelector('.play-market-fly')?.textContent).toBe(`+${flowerSellPrice('tulip')}`)
  })
})

describe('성장 허브 안의 장터 — 머리 지갑(HubWallet) 하나만 잔액을 보인다', () => {
  const sellCard = (name: string) => [...host.querySelectorAll('.play-market-sell .play-market-card')].find(el => el.querySelector('.play-market-card-name')?.textContent === name)

  it('허브 안: 장터 머리 잔액 칩이 없고, 판 그림은 허브 지갑으로 날아간다(가격표·+N·고마워요 안내는 그대로)', async () => {
    const hub = document.createElement('p')
    hub.setAttribute('data-hub-wallet', '')
    hub.getBoundingClientRect = () => ({ left: 500, top: 10, width: 100, height: 40, right: 600, bottom: 50, x: 500, y: 10, toJSON: () => ({}) }) as DOMRect
    document.body.append(hub)
    try {
      localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: ['tulip'] }))
      await act(async () => root.render(<HubWalletProvider shown><PlayMarket growth={growth} childId={KID} /></HubWalletProvider>))
      expect(host.querySelector('.play-market-wallet')).toBeNull()
      expect(host.querySelector('.play-market-price')).not.toBeNull()
      await click([...sellCard('tulip')!.querySelectorAll('button')].find(button => button.textContent?.includes('Sell')))
      // 장터 안에는 날아가는 그림이 없고, 문서 맨 위 층에서 허브 지갑 가운데(550, 30)를 향한다
      expect(host.querySelector('.play-market-fly')).toBeNull()
      const fly = [...document.body.children].find(node => node.classList.contains('play-market-fly')) as HTMLElement
      expect(fly.getAttribute('data-dest')).toBe('hub')
      expect(fly.getAttribute('aria-hidden')).toBe('true')
      expect(fly.textContent).toBe(`+${flowerSellPrice('tulip')}`)
      expect(fly.style.getPropertyValue('--fly-x')).toBe(`${550 - parseFloat(fly.style.left)}px`)
      expect(fly.style.getPropertyValue('--fly-y')).toBe(`${30 - parseFloat(fly.style.top)}px`)
      expect(host.querySelector('.play-market-arc')?.textContent).toBe(`+${flowerSellPrice('tulip')}`)
      expect(host.querySelector('.play-market-greet')?.textContent).toContain(`${flowerSellPrice('tulip')} coins`)
    } finally { hub.remove() }
  })

  it('허브 밖(감싸지 않음)에서는 장터 머리에 잔액 칩이 있고 판 그림은 장터 안에서 난다', async () => {
    localStorage.setItem(`everyen-play-garden:${KID}`, JSON.stringify({ ...EMPTY_GARDEN, vase: ['tulip'] }))
    await act(async () => root.render(<PlayMarket growth={growth} childId={KID} />))
    expect(host.querySelector('.play-market-wallet')).not.toBeNull()
    await click([...sellCard('tulip')!.querySelectorAll('button')].find(button => button.textContent?.includes('Sell')))
    expect(host.querySelector('.play-market-fly')?.getAttribute('data-dest')).toBe('local')
  })
})
