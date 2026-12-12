// apps/web/src/lib/play-content/__tests__/market-shop.test.ts
// 장터 한 곳 상점: 장부 = 지갑(들어온 합 − 쓴 합 = 잔액) · 0 줄 숨김 · 부엉이 주문서(사흘짜리 큰 주문 + 쉬운 주문, 결정적, 벌칙 없음)
import { describe, expect, it } from 'vitest'
import { coinBalance } from '../coins'
import { EMPTY_GARDEN, flowerSellPrice, gardenEarned, gardenSpent, SEEDS, type GardenState, type SeedId } from '../garden'
import { EMPTY_HOME, homeSpent, type HomeState } from '../home'
import { careSpent, type CareRecord } from '../pet-care'
import { trackCoins } from '../seasons'
import { SOUVENIR_PRICE, type TripState } from '../expedition'
import type { DecorationId } from '../decorations'
import type { PlayGrowth } from '../growth'
import {
  checkOrder, cleanMarket, deliverOrder, EASY_ORDER_BONUS, easyOrder, EMPTY_MARKET, flowersLeft, LEGACY_ORDER_BONUS, ledgerFromRecords, ledgerHeadline, ledgerSide, ledgerTotals,
  MAIN_ORDER_BONUS, marketEarned, ORDER_BONUS_PER_DAY_CAP, ORDER_WINDOW, orderBonus, orderDaysLeft, orderDone, orderEarned, orderFromRecord, orderWindowStart, owlOrder,
  lockIncome, salesEarned, sellFlower, souvenirsLeft, type LedgerRecords, type MarketState,
} from '../market'
import { mergeValue } from '../hub-sync'

function growth(total: number, week: number, playDays: number, daysThisWeek: number, known: number): PlayGrowth {
  const s = (t: number, w: number) => ({ total: t, today: 0, week: w })
  return { skills: { listen: s(total, week), speak: s(0, 0), read: s(0, 0), write: s(0, 0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek, playDays }
}

/** 지갑 정본(useWallet = coinBalance + useOtherSpent)과 같은 식 */
function wallet(records: LedgerRecords): number {
  const other = careSpent(records.care) + (records.careFolded ?? 0) + homeSpent(records.home) + gardenSpent(records.garden) - gardenEarned(records.garden)
    - trackCoins(records.claims) - marketEarned(records.market, records.garden)
  return coinBalance(records.growth, records.bought, other, records.paid)
}

const TODAY = 20_800
const garden: GardenState = { ...EMPTY_GARDEN, vase: ['tulip', 'tulip', 'tulip', 'daisy', 'rose'], paid: 64, refunded: 30, earned: 7 }
const home: HomeState = { ...EMPTY_HOME, owned: ['sun-rug'] }
const care: CareRecord[] = [{ item: 'cookie', day: TODAY - 20 }, { item: 'ball', day: TODAY - 9 }, { item: 'cake', day: TODAY }]
const trips: TripState = { trip: null, album: [{ place: 'word-forest', companionId: 'c', souvenir: '낱말 나뭇잎', en: 'a', ko: 'a', n: 1 }] }

function records(over: Partial<LedgerRecords> = {}): LedgerRecords {
  return {
    growth: growth(400, 24, 40, 3, 120), bought: ['star-lamp'], paid: {}, care, home, garden,
    market: { ...EMPTY_MARKET, soldFlowers: { daisy: 1 }, soldSouvenirs: [1] }, claims: ['track:spring:2027:1', 'track:spring:2027:3'], today: TODAY, ...over,
  }
}

describe('금화 장부 = 지갑', () => {
  it('들어온 합 − 쓴 합 = 잔액(이번 주 밖의 놀이·논 날·돌봄 포함)', () => {
    const r = records()
    const totals = ledgerTotals(ledgerFromRecords(r))
    expect(totals.balance).toBe(wallet(r))
    expect(totals.balance).toBeGreaterThan(0)
    const ledger = ledgerFromRecords(r)
    expect(ledger.income.find(line => line.key === 'before')?.amount).toBe((400 - 24) + (40 - 3) * 2)
    expect(ledger.spend.find(line => line.key === 'care-before')?.amount).toBe(5 + 10)
  })

  it('특가로 낸 값·주문서·수확 이득·이벤트까지 여러 경우에 늘 같다', () => {
    const cases: Partial<LedgerRecords>[] = [
      {},
      { paid: { 'star-lamp': 24 } as Partial<Record<DecorationId, number>> },
      { growth: growth(0, 0, 0, 0, 0), bought: [], care: [], home: EMPTY_HOME, garden: EMPTY_GARDEN, market: EMPTY_MARKET, claims: [] },
      { market: { ...EMPTY_MARKET, orders: [{ day: TODAY - 1, seed: 'tulip', count: 2 }, { day: TODAY, count: 1, souvenir: 1 }] } },
      // 예전 하루짜리 기록 + 새 큰 주문 · 쉬운 주문 기록이 섞여 있어도
      { market: { ...EMPTY_MARKET, orders: [{ day: TODAY - 7, seed: 'tulip', count: 1 }, { day: orderWindowStart(TODAY), slot: 'main', seed: 'tulip', count: 2 }, { day: orderWindowStart(TODAY), slot: 'easy', seed: 'daisy', count: 1 }] } },
      // 목표를 정해도 잔액은 그대로
      { market: { ...EMPTY_MARKET, goals: { small: 'star-lamp', big: 'treasure' } } },
      { growth: growth(12, 30, 2, 5, 3) }, // 깨진 기록: 이번 주가 누적보다 크다
    ]
    for (const over of cases) {
      const r = records(over)
      const ledger = ledgerFromRecords(r)
      expect(ledgerTotals(ledger).balance).toBe(wallet(r))
      // 맨 위 요약도 장부 값에서 나온다 — 학습 몫은 번 금화를 넘지 않는다
      const head = ledgerHeadline(ledger)
      expect(head.learnTotal).toBeLessThanOrEqual(head.earnedTotal)
      expect(head.earnedTotal).toBeLessThanOrEqual(ledgerTotals(ledger).income)
    }
  })

  it('접어 둔 옛 돌봄 금화도 지난주까지 돌봄에 더해 장부와 지갑이 같다', () => {
    const r = records({ careFolded: 37 })
    const ledger = ledgerFromRecords(r)
    expect(ledgerTotals(ledger).balance).toBe(wallet(r))
    expect(ledger.spend.find(line => line.key === 'care-before')?.amount).toBe(5 + 10 + 37)
  })

  it('지갑이 0에서 멈추면 그 차이를 한 줄로 보여 식을 맞춘다', () => {
    const r = records({ growth: growth(5, 0, 0, 0, 0), bought: ['treasure'] })
    const ledger = ledgerFromRecords(r)
    expect(wallet(r)).toBe(0)
    expect(ledgerTotals(ledger).balance).toBe(0)
    expect(ledger.income.at(-1)?.key).toBe('floor')
  })

  it('금액 0 인 줄은 보이지 않는다(「-0」 없음)', () => {
    const ledger = ledgerFromRecords(records({ growth: growth(10, 0, 1, 0, 0), care: [], bought: [], home: EMPTY_HOME, garden: EMPTY_GARDEN, market: EMPTY_MARKET, claims: [] }))
    for (const tone of ['in', 'out'] as const) for (const scope of ['week', 'total'] as const) {
      expect(ledgerSide(ledger, tone, scope).every(line => line.amount > 0)).toBe(true)
    }
    expect(ledgerSide(ledger, 'out', 'week')).toEqual([])
    expect(ledgerSide(ledger, 'in', 'week')).toEqual([])
  })
})

describe('부엉이 주문서 — 사흘짜리 큰 주문', () => {
  it('사흘 묶음 번호만으로 정해지고, 묶음 안에서는 같은 주문이다', () => {
    const start = orderWindowStart(TODAY)
    expect(TODAY - start).toBeGreaterThanOrEqual(0)
    expect(TODAY - start).toBeLessThan(ORDER_WINDOW)
    for (let i = 0; i < ORDER_WINDOW; i++) expect(owlOrder(start + i)).toEqual(owlOrder(start))
    expect(owlOrder(start)).toMatchObject({ day: start, until: start + ORDER_WINDOW - 1, slot: 'main' })
    expect(orderWindowStart(-1)).toBe(-3)
    expect([0, 1, 2].map(i => orderDaysLeft(owlOrder(start + i), start + i))).toEqual([3, 2, 1])
  })

  it('여러 묶음에 걸쳐 고르게 달라지고, 오래 자라는 장미·별방울꽃은 큰 주문에 나오지 않는다', () => {
    const orders = Array.from({ length: 80 }, (_, i) => owlOrder(TODAY + i * ORDER_WINDOW))
    expect(new Set(orders.map(order => order.english)).size).toBeGreaterThan(10)
    expect(orders.some(order => order.kind === 'souvenir')).toBe(true)
    for (const order of orders) {
      expect(order.english).toMatch(/^[A-Z][A-Za-z ,']+[.?]$/)
      if (order.kind === 'flower') {
        expect(['daisy', 'tulip', 'sunflower', 'lavender']).toContain(order.seed)
        expect(order.count).toBeGreaterThanOrEqual(1)
        expect(order.count).toBeLessThanOrEqual(3)
        expect(order.reward).toBe(order.count * flowerSellPrice(order.seed!) + MAIN_ORDER_BONUS)
        if (order.count > 1) expect(order.english).toMatch(/\b(two|three|Two|Three)\b/)
      } else {
        expect(order.reward).toBe(SOUVENIR_PRICE + MAIN_ORDER_BONUS)
      }
    }
  })

  it('보너스 합(큰 주문 + 쉬운 주문)은 사흘에 하루 상한 × 3 을 넘지 않는다(coins.ts 균형 유지)', () => {
    expect(MAIN_ORDER_BONUS + EASY_ORDER_BONUS).toBeLessThanOrEqual(ORDER_BONUS_PER_DAY_CAP * ORDER_WINDOW)
    expect(ORDER_BONUS_PER_DAY_CAP).toBe(LEGACY_ORDER_BONUS)
    expect([orderBonus('main'), orderBonus('easy'), orderBonus(undefined)]).toEqual([MAIN_ORDER_BONUS, EASY_ORDER_BONUS, LEGACY_ORDER_BONUS])
  })

  const flowerDay = Array.from({ length: 300 }, (_, i) => TODAY + i * ORDER_WINDOW).find(day => owlOrder(day).kind === 'flower' && owlOrder(day).count >= 2)!
  const souvenirDay = Array.from({ length: 300 }, (_, i) => TODAY + i * ORDER_WINDOW).find(day => owlOrder(day).kind === 'souvenir')!

  it('틀리면 그대로(벌칙 없음), 맞으면 묶음에 한 번만 납품되고 꽃이 줄고 금화가 는다', () => {
    const order = owlOrder(flowerDay)
    const seed = order.seed as SeedId
    const other = SEEDS.find(item => item.id !== seed)!.id
    const vase: GardenState = { ...EMPTY_GARDEN, vase: Array<SeedId>(3).fill(seed) }
    const market: MarketState = EMPTY_MARKET
    expect(checkOrder(market, vase, trips, order, { seed: other, count: order.count })).toBe('wrong-kind')
    expect(checkOrder(market, vase, trips, order, { seed, count: order.count === 3 ? 2 : 3 })).toBe('wrong-count')
    expect(checkOrder(market, EMPTY_GARDEN, trips, order, { seed, count: order.count })).toBe('not-enough')
    expect(deliverOrder(market, vase, trips, order, { seed: other, count: order.count })).toBe(market)
    const done = deliverOrder(market, vase, trips, order, { seed, count: order.count })
    expect(done.orders).toEqual([{ day: order.day, slot: 'main', seed, count: order.count }])
    // 묶음의 어느 날에도 납품 완료로 보이고, 다음 묶음에는 새 주문이다
    for (let i = 0; i < ORDER_WINDOW; i++) expect(orderDone(done, order.day + i)).toBe(true)
    expect(orderDone(done, order.day + ORDER_WINDOW)).toBe(false)
    expect(orderDone(done, flowerDay, 'easy')).toBe(false)
    expect(flowersLeft(done, vase)[seed]).toBe(3 - order.count)
    expect(marketEarned(done, vase) - marketEarned(market, vase)).toBe(order.reward)
    expect(orderEarned(done, vase)).toBe(order.reward)
    expect(salesEarned(done, vase)).toBe(0)
    expect(checkOrder(done, vase, trips, order, { seed, count: order.count })).toBe('done')
    expect(deliverOrder(done, vase, trips, order, { seed, count: order.count })).toBe(done)
    expect(orderFromRecord(done.orders![0])?.korean).toBe(order.korean)
  })

  it('기념품 주문은 아직 안 판 기념품 하나로 납품하고, 납품한 기념품은 다시 팔 수 없다', () => {
    const order = owlOrder(souvenirDay)
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, trips, order, { seed: 'daisy', count: 1 })).toBe('wrong-kind')
    expect(checkOrder({ ...EMPTY_MARKET, soldSouvenirs: [1] }, EMPTY_GARDEN, trips, order, { souvenir: 1 })).toBe('not-enough')
    const done = deliverOrder(EMPTY_MARKET, EMPTY_GARDEN, trips, order, { souvenir: 1 })
    expect(souvenirsLeft(done, trips)).toEqual([])
    expect(marketEarned(done)).toBe(SOUVENIR_PRICE + MAIN_ORDER_BONUS)
  })

  it('판 꽃과 납품 꽃을 합쳐 꽃병보다 많이 세지 않는다', () => {
    const vase: GardenState = { ...EMPTY_GARDEN, vase: ['tulip', 'tulip'] }
    const sold = sellFlower(sellFlower(EMPTY_MARKET, vase, 'tulip'), vase, 'tulip')
    const forged: MarketState = { ...sold, orders: [{ day: 1, seed: 'tulip', count: 2 }] }
    expect(orderEarned(forged, vase)).toBe(0)
    expect(marketEarned(forged, vase)).toBe(2 * flowerSellPrice('tulip'))
  })
})

describe('부엉이 주문서 — 쉬운 주문', () => {
  const start = orderWindowStart(TODAY)
  const none = Object.fromEntries(SEEDS.map(seed => [seed.id, 0])) as Record<SeedId, number>

  it('지금 가진 꽃·기념품으로 바로 채울 수 있는 것만 주문한다', () => {
    for (let w = 0; w < 40; w++) {
      const day = start + w * ORDER_WINDOW
      const main = owlOrder(day, 0)
      for (const seed of SEEDS) {
        const left = { ...none, [seed.id]: 1 }
        // 큰 주문과 같은 꽃뿐이면 쉬운 주문은 없다(같은 요구 두 장 없음 — E10)
        if (main.seed === seed.id) { expect(easyOrder(day, left, [])).toBeNull(); continue }
        const order = easyOrder(day, left, [])!
        expect(order).toMatchObject({ slot: 'easy', kind: 'flower', seed: seed.id, count: 1, day })
        expect(order.reward).toBe(flowerSellPrice(seed.id) + EASY_ORDER_BONUS)
        const vase: GardenState = { ...EMPTY_GARDEN, vase: [seed.id] }
        expect(checkOrder(EMPTY_MARKET, vase, trips, order, { seed: seed.id, count: 1 })).toBe('ok')
      }
      const many = easyOrder(day, { ...none, rose: 5, daisy: 5 }, [])!
      expect(many.count).toBeGreaterThanOrEqual(1)
      expect(many.count).toBeLessThanOrEqual(2)
      // 종류를 모르는 기념품(예전 호출)은 큰 주문이 「아무 기념품」이 아닐 때만
      if (owlOrder(day, 1).kind === 'souvenir') expect(easyOrder(day, none, [3])).toBeNull()
      else expect(easyOrder(day, none, [3])).toMatchObject({ kind: 'souvenir', slot: 'easy' })
    }
    expect(easyOrder(start, none, [])).toBeNull()
  })

  it('결정적이고 묶음 안에서는 같은 주문 · 큰 주문의 꽃과 겹치지 않는 것을 먼저 고른다', () => {
    const left = { ...none, daisy: 2, tulip: 2, sunflower: 1, lavender: 1, rose: 1, starbell: 1 }
    for (let w = 0; w < 40; w++) {
      const day = start + w * ORDER_WINDOW
      const order = easyOrder(day, left, [1])!
      expect(easyOrder(day + 2, left, [1])).toEqual(order)
      const main = owlOrder(day)
      if (main.kind === 'flower') expect(order.seed).not.toBe(main.seed)
      else expect(order.kind).toBe('flower')
    }
  })

  it('큰 주문과 따로 한 번씩 납품되고, 보너스는 각자 한 번', () => {
    const vase: GardenState = { ...EMPTY_GARDEN, vase: ['daisy', 'daisy', 'daisy', 'rose'] }
    const easy = easyOrder(start, flowersLeft(EMPTY_MARKET, vase), [])!
    const pick = { seed: easy.seed!, count: easy.count }
    const done = deliverOrder(EMPTY_MARKET, vase, trips, easy, pick)
    expect(orderDone(done, start, 'easy')).toBe(true)
    expect(orderDone(done, start, 'main')).toBe(false)
    expect(checkOrder(done, vase, trips, easy, pick)).toBe('done')
    expect(orderEarned(done, vase)).toBe(easy.reward)
  })
})

describe('부엉이 주문서 — 예전 기록과 저장값', () => {
  it('예전 하루짜리 기록은 보너스 3 그대로 세고(지갑이 줄지 않는다), 그날이 든 묶음의 큰 주문을 채운 것으로 본다', () => {
    const vase: GardenState = { ...EMPTY_GARDEN, vase: ['tulip', 'tulip'] }
    const legacy: MarketState = { ...EMPTY_MARKET, orders: [{ day: TODAY, seed: 'tulip', count: 2 }] }
    expect(orderEarned(legacy, vase)).toBe(2 * flowerSellPrice('tulip') + LEGACY_ORDER_BONUS)
    const start = orderWindowStart(TODAY)
    for (let i = 0; i < ORDER_WINDOW; i++) expect(orderDone(legacy, start + i)).toBe(true)
    expect(orderDone(legacy, TODAY, 'easy')).toBe(false)
    expect(checkOrder(legacy, vase, trips, owlOrder(TODAY), { seed: 'tulip', count: 1 })).toBe('done')
    expect(orderFromRecord(legacy.orders![0])?.korean).toBe('튤립 2송이 주세요.')
    // 저장 → 다시 읽어도 그대로
    expect(cleanMarket(JSON.parse(JSON.stringify(legacy))).orders).toEqual(legacy.orders)
  })

  it('저장값 정리: 예전 기록은 하루 한 장, 새 기록은 묶음·칸마다 한 장 · 아는 꽃 · 1~3송이만', () => {
    const cleaned = cleanMarket({ orders: [
      { day: 5, seed: 'tulip', count: 2 }, { day: 5, seed: 'rose', count: 1 }, { day: 6, seed: 'nope', count: 1 }, { day: 7, seed: 'daisy', count: 9 }, { day: 8, souvenir: 2, count: 1 },
      { day: 10, slot: 'main', seed: 'daisy', count: 3 }, { day: 9, slot: 'main', seed: 'tulip', count: 1 }, { day: 11, slot: 'easy', souvenir: 3, count: 1 }, { day: 9, slot: 'weird', seed: 'daisy', count: 1 }, 'x',
    ] })
    expect(cleaned.orders).toEqual([
      { day: 5, seed: 'tulip', count: 2 }, { day: 8, count: 1, souvenir: 2 },
      { day: 9, slot: 'main', seed: 'daisy', count: 3 }, { day: 9, slot: 'easy', count: 1, souvenir: 3 },
    ])
    expect('orders' in cleanMarket({})).toBe(false)
  })
})

describe('Round 8 (6) — 이미 번 장터 수입은 장부로 고정, 꽃병이 줄어도 다시 계산으로 줄지 않는다', () => {
  const trips: TripState = { trip: null, album: [] }
  const full: GardenState = { ...EMPTY_GARDEN, vase: ['tulip', 'tulip', 'tulip', 'daisy'] }
  const fewer: GardenState = { ...EMPTY_GARDEN, vase: ['daisy'] } // 꽃병을 옮기거나 동기화로 꽃병 기록이 줄었다
  it('판매·주문서 수입이 꽃병이 줄어도 그대로다', () => {
    let state = sellFlower(sellFlower(EMPTY_MARKET, full, 'tulip'), full, 'tulip')
    const order = { ...owlOrder(TODAY), kind: 'flower' as const, seed: 'tulip' as SeedId, count: 1, reward: flowerSellPrice('tulip') + MAIN_ORDER_BONUS, slot: 'main' as const }
    state = deliverOrder(state, full, trips, order, { seed: 'tulip', count: 1 })
    const before = { sales: salesEarned(state, full), orders: orderEarned(state, full), total: marketEarned(state, full) }
    expect(before.sales).toBe(2 * flowerSellPrice('tulip'))
    expect(before.orders).toBe(order.reward)
    // 다시 읽어도(정리 · 허브 합치기) 장부가 남는다
    const loaded = cleanMarket(JSON.parse(JSON.stringify(state)))
    for (const value of [state, loaded]) {
      expect(salesEarned(value, fewer)).toBe(before.sales)
      expect(orderEarned(value, fewer)).toBe(before.orders)
      expect(marketEarned(value, fewer)).toBe(before.total)
    }
    // 두 기기 장부는 큰 쪽(쌓기 규칙에 걸리지 않는 이름)
    const merged = cleanMarket(JSON.parse(mergeValue(JSON.stringify(state), JSON.stringify(EMPTY_MARKET), JSON.stringify(EMPTY_MARKET), 'everyen-play-market:*')))
    expect(marketEarned(merged, fewer)).toBe(before.total)
  })
  it('장부가 없던 옛 기록은 lockIncome 이 지금 꽃병으로 고정한다 — 그 뒤 꽃병이 줄어도 그대로', () => {
    const legacy = cleanMarket({ soldFlowers: { tulip: 3 }, soldSouvenirs: [], gifts: [], orders: [{ day: 5, seed: 'daisy', count: 1 }] })
    const earned = marketEarned(legacy, full)
    expect(marketEarned(legacy, fewer)).toBeLessThan(earned) // 고정 전: 다시 계산하면 줄어든다(재현)
    const locked = lockIncome(legacy, full)
    expect(lockIncome(locked, full)).toBe(locked) // 바뀐 것이 없으면 같은 객체(저장하지 않는다)
    expect(marketEarned(locked, fewer)).toBe(earned)
    expect(lockIncome(locked, fewer)).toBe(locked) // 꽃병이 줄어도 장부를 낮추지 않는다
  })
  it('장부는 판 기록을 넘지 못한다(깨진 값이 금화를 만들지 않는다)', () => {
    const forged = cleanMarket({ soldFlowers: { tulip: 1 }, keptSold: { tulip: 50, rose: 9 }, orderFloor: 10_000 })
    expect(forged.keptSold).toEqual({ tulip: 1 })
    expect(salesEarned(forged, EMPTY_GARDEN)).toBe(flowerSellPrice('tulip'))
    expect(orderEarned(forged, EMPTY_GARDEN)).toBe(0)
  })
  it('불변식: 팔기·납품을 이어 하고 꽃병을 줄여 가도 장터 수입은 한 번도 줄지 않는다', () => {
    let state: MarketState = EMPTY_MARKET
    let garden: GardenState = { ...EMPTY_GARDEN, vase: Array<SeedId>(12).fill('daisy') }
    let last = 0
    for (let step = 0; step < 24; step += 1) {
      if (step % 3 === 0) state = lockIncome(sellFlower(state, garden, 'daisy'), garden)
      else if (step % 3 === 1) {
        const start = orderWindowStart(TODAY + step * ORDER_WINDOW)
        const order = { ...owlOrder(start), day: start, until: start + ORDER_WINDOW - 1, kind: 'flower' as const, seed: 'daisy' as SeedId, count: 1, reward: flowerSellPrice('daisy') + MAIN_ORDER_BONUS, slot: 'main' as const }
        state = deliverOrder(state, garden, trips, order, { seed: 'daisy', count: 1 })
      } else garden = { ...garden, vase: garden.vase.slice(1) }
      const now = marketEarned(state, garden)
      expect(now).toBeGreaterThanOrEqual(last)
      last = now
    }
    expect(last).toBeGreaterThan(0)
  })
})
