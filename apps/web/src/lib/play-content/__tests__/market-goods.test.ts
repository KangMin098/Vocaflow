// apps/web/src/lib/play-content/__tests__/market-goods.test.ts
// 장터 「경제」 보강: 기념품이 없으면 큰 주문이 꽃으로 바뀐다(사흘 동안 할 일이 있다) · 배움 가게(그림책 한 쪽 · 재주 수업)는
// 정해진 순서·고정가로 금화를 쓰고 지갑·장부에 그대로 빠진다 · 저금 목표는 금화가 많아도 비지 않는다.
import { describe, expect, it } from 'vitest'
import { coinBalance } from '../coins'
import { EMPTY_GARDEN, gardenEarned, gardenSpent } from '../garden'
import { EMPTY_HOME, homeSpent } from '../home'
import { careSpent } from '../pet-care'
import { trackCoins } from '../seasons'
import type { PlayGrowth } from '../growth'
import {
  buyGood, cleanMarket, easyOrder, EMPTY_MARKET, goalPrice, goalSlotOf, goodOf, goodsSpent, ledgerFromRecords, ledgerTotals, MARKET_GOODS, marketEarned,
  nextGoods, ORDER_WINDOW, orderWindowStart, ownedGoods, owlOrder, recommendGoal, setGoal, STORY_PAGES, TRICK_LESSONS, type LedgerRecords,
} from '../market'

const TODAY = 20_800

function growth(plays: number): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 0 }
}

/** 지갑 정본(useWallet = coinBalance + useOtherSpent)과 같은 식 */
function wallet(records: LedgerRecords): number {
  const other = careSpent(records.care) + (records.careFolded ?? 0) + homeSpent(records.home) + gardenSpent(records.garden) - gardenEarned(records.garden)
    - trackCoins(records.claims) - marketEarned(records.market, records.garden)
  return coinBalance(records.growth, records.bought, other, records.paid)
}

describe('큰 주문 — 기념품이 없으면 꽃 주문으로(결정적)', () => {
  const souvenirDays = Array.from({ length: 400 }, (_, i) => orderWindowStart(TODAY) + i * ORDER_WINDOW).filter(day => owlOrder(day).kind === 'souvenir')

  it('기념품 주문 묶음에서 남은 기념품이 0 이면 같은 묶음의 꽃 주문, 있으면 기념품 주문', () => {
    expect(souvenirDays.length).toBeGreaterThan(10)
    for (const day of souvenirDays) {
      const flower = owlOrder(day, 0)
      expect(flower).toMatchObject({ kind: 'flower', slot: 'main', day })
      expect(flower.seed).not.toBeNull()
      expect(flower.count).toBeGreaterThanOrEqual(1)
      // 같은 묶음·같은 가진 것이면 같은 주문(사흘 내내)
      for (let i = 0; i < ORDER_WINDOW; i++) expect(owlOrder(day + i, 0)).toEqual(flower)
      expect(owlOrder(day, 2).kind).toBe('souvenir')
    }
  })

  it('꽃 주문 묶음은 기념품 수와 상관없이 그대로', () => {
    for (let i = 0; i < 60; i++) {
      const day = TODAY + i * ORDER_WINDOW
      if (owlOrder(day).kind === 'flower') expect(owlOrder(day, 0)).toEqual(owlOrder(day))
    }
  })

  it('쉬운 주문도 같은 큰 주문(기념품 없음 → 꽃)을 피해 고른다', () => {
    const none = { daisy: 0, tulip: 0, sunflower: 0, lavender: 0, rose: 0, starbell: 0 }
    for (const day of souvenirDays) {
      const main = owlOrder(day, 0)
      const left = { ...none, daisy: 1, tulip: 1, sunflower: 1, lavender: 1, rose: 1 }
      const easy = easyOrder(day, left, [])!
      expect(easy.kind).toBe('flower')
      expect(easy.seed).not.toBe(main.seed)
    }
  })
})

describe('배움 가게 — 그림책 한 쪽 · 재주 수업', () => {
  it('정해진 순서·고정가, 뒤로 갈수록 비싸고 영어·뜻이 있다', () => {
    for (const list of [STORY_PAGES, TRICK_LESSONS]) {
      expect(list.map(good => good.step)).toEqual(list.map((_, i) => i + 1))
      for (let i = 1; i < list.length; i++) expect(list[i].price).toBeGreaterThan(list[i - 1].price)
      for (const good of list) {
        expect(good.english).toMatch(/^[A-Z][A-Za-z ,'"!.]+$/)
        expect(good.korean.length).toBeGreaterThan(2)
        expect(goodOf(good.id)).toBe(good)
        expect(goalPrice(good.id)).toBe(good.price)
      }
    }
    // 중후반 소비처: 다 열려면 보통 학습자(하루 11)로 몇 달
    expect(MARKET_GOODS.reduce((sum, good) => sum + good.price, 0)).toBeGreaterThan(11 * 200)
    expect(new Set(MARKET_GOODS.map(good => good.id)).size).toBe(MARKET_GOODS.length)
  })

  it('다음 것만, 금화가 충분할 때만 연다 — 한 번 연 것은 다시 사지 않는다', () => {
    expect(nextGoods(EMPTY_MARKET).map(good => good.id)).toEqual(['story-1', 'lesson-1'])
    expect(buyGood(EMPTY_MARKET, 'story-1', 39)).toBe(EMPTY_MARKET)
    expect(buyGood(EMPTY_MARKET, 'story-2', 10_000)).toBe(EMPTY_MARKET)
    expect(buyGood(EMPTY_MARKET, 'nope', 10_000)).toBe(EMPTY_MARKET)
    const one = buyGood(EMPTY_MARKET, 'story-1', 40)
    expect(one.goods).toEqual(['story-1'])
    expect(buyGood(one, 'story-1', 10_000)).toBe(one)
    expect(nextGoods(one).map(good => good.id)).toEqual(['story-2', 'lesson-1'])
    const all = STORY_PAGES.reduce((state, good) => buyGood(state, good.id, 10_000), EMPTY_MARKET)
    expect(nextGoods(all).map(good => good.id)).toEqual(['lesson-1'])
    expect(goodsSpent(all)).toBe(STORY_PAGES.reduce((sum, good) => sum + good.price, 0))
  })

  it('연 값은 지갑과 장부에서 똑같이 빠진다(들어온 − 쓴 = 지갑)', () => {
    const base: LedgerRecords = { growth: growth(500), bought: [], paid: {}, care: [], home: EMPTY_HOME, garden: EMPTY_GARDEN, market: EMPTY_MARKET, claims: [], today: TODAY }
    const before = wallet(base)
    const market = buyGood(buyGood(EMPTY_MARKET, 'story-1', before), 'lesson-1', before - 40)
    const after: LedgerRecords = { ...base, market }
    expect(wallet(after)).toBe(before - 40 - 90)
    const ledger = ledgerFromRecords(after)
    expect(ledgerTotals(ledger).balance).toBe(wallet(after))
    expect(ledger.spend.find(line => line.key === 'goods')).toMatchObject({ label: '배움 가게', amount: 130, scope: 'total' })
    expect(marketEarned(market)).toBe(-130)
  })

  it('저장값 정리: 모르는 id·중복은 버린다(두 기기에서 같은 쪽을 열어 합쳐져도 값은 한 번)', () => {
    const clean = cleanMarket({ soldFlowers: {}, soldSouvenirs: [], gifts: [], goods: ['story-1', 'story-1', 'x', 3, 'lesson-1'] })
    expect(clean.goods).toEqual(['story-1', 'lesson-1'])
    expect(goodsSpent(clean)).toBe(130)
    expect(ownedGoods(clean).map(good => good.id)).toEqual(['story-1', 'lesson-1'])
    expect('goods' in cleanMarket({})).toBe(false)
  })

  it('상품도 값에 맞는 저금 목표 칸에 들어간다', () => {
    const page = STORY_PAGES[STORY_PAGES.length - 1]
    const state = setGoal(EMPTY_MARKET, page.id)
    expect(state.goals[goalSlotOf(page.price)]).toBe(page.id)
    expect(cleanMarket(JSON.parse(JSON.stringify(state))).goals[goalSlotOf(page.price)]).toBe(page.id)
  })
})

describe('추천 목표 — 아직 못 산 가장 가까운 것', () => {
  const pool = [
    { id: 'page', name: 'p', price: 40, kind: 'good' as const },
    { id: 'lamp', name: 'l', price: 30, kind: 'decor' as const },
    { id: 'rug', name: 'r', price: 120, kind: 'furniture' as const },
  ]
  it('못 사는 것이 있으면 그중 가장 싼 것, 모두 살 수 있으면 가장 싼 것(비지 않는다)', () => {
    expect(recommendGoal(pool, 35)?.id).toBe('page')
    expect(recommendGoal(pool, 100)?.id).toBe('rug')
    expect(recommendGoal(pool, 464)?.id).toBe('lamp')
    expect(recommendGoal([], 464)).toBeNull()
  })
})
