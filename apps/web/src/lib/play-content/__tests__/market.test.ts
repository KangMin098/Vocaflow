// apps/web/src/lib/play-content/__tests__/market.test.ts
import { describe, expect, it } from 'vitest'
import { EMPTY_GARDEN, flowerSellPrice, harvestCoins, SEEDS, type GardenState } from '../garden'
import { PLACES, SOUVENIR_PRICE, type AlbumCard, type TripState } from '../expedition'
import type { ShopItem } from '../coins'
import { BIG_GOAL_MIN, clearGoal, cleanMarket, dailyPick, EMPTY_MARKET, flowersLeft, giftFlower, giftMoodToday, goalPrice, goalProgress, goalSlotOf, marketEarned, sellFlower, sellSouvenir, setGoal, souvenirsLeft } from '../market'
import { checkOrder, easyOrder, heldSouvenirs, lockIncome, ORDER_WINDOW, orderEarned, orderFromRecord, orderWindowStart, owlOrder, SOUVENIR_CHOICES, souvenirChoices, souvenirNoun, type HeldSouvenir } from '../market'
import type { SeedId } from '../garden'

const garden: GardenState = { ...EMPTY_GARDEN, vase: ['daisy', 'rose', 'daisy'] }
const trips: TripState = { trip: null, album: [
  { place: 'word-forest', companionId: 'c', souvenir: '낱말 나뭇잎', en: 'a', ko: 'a', n: 1 },
  { place: 'star-sky', companionId: 'c', souvenir: '별 조각', en: 'b', ko: 'b', n: 2 },
] }

describe('market', () => {
  it('sells each flower only once', () => {
    let state = sellFlower(EMPTY_MARKET, garden, 'daisy')
    state = sellFlower(state, garden, 'daisy')
    const third = sellFlower(state, garden, 'daisy')
    expect(third).toBe(state)
    expect(flowersLeft(state, garden).daisy).toBe(0)
    expect(sellFlower(state, garden, 'tulip')).toBe(state)
  })

  it('sells each souvenir only once', () => {
    const state = sellSouvenir(EMPTY_MARKET, trips, 2)
    expect(sellSouvenir(state, trips, 2)).toBe(state)
    expect(sellSouvenir(state, trips, 9)).toBe(state)
    expect(souvenirsLeft(state, trips)).toEqual([1])
  })

  it('earns fixed coins and never more than the vase holds', () => {
    let state = sellFlower(EMPTY_MARKET, garden, 'daisy')
    state = sellFlower(state, garden, 'rose')
    state = sellSouvenir(state, trips, 1)
    expect(marketEarned(state, garden)).toBe(flowerSellPrice('daisy') + flowerSellPrice('rose') + SOUVENIR_PRICE)
    expect(marketEarned({ ...state, soldFlowers: { daisy: 50 } }, garden)).toBe(2 * flowerSellPrice('daisy') + SOUVENIR_PRICE)
    expect(marketEarned(EMPTY_MARKET)).toBe(0)
  })

  it('a 1-star flower sold pays back exactly its seed cost; only 3-star flowers profit', () => {
    for (const seed of SEEDS) {
      expect(harvestCoins(seed.id, 1) + flowerSellPrice(seed.id)).toBe(seed.price)
      expect(harvestCoins(seed.id, 3) + flowerSellPrice(seed.id)).toBeGreaterThan(seed.price)
    }
  })

  it('gifts use a flower but earn nothing', () => {
    const state = giftFlower(EMPTY_MARKET, garden, 'rose', 'fox', 100)
    expect(flowersLeft(state, garden).rose).toBe(0)
    expect(sellFlower(state, garden, 'rose')).toBe(state)
    expect(marketEarned(state, garden)).toBe(0)
    expect(giftMoodToday(state, 'fox', 100)).toBe(1)
    expect(giftMoodToday(state, 'fox', 101)).toBe(0)
  })

  it('goal progress', () => {
    expect(goalProgress(80, 20)).toEqual({ price: 80, have: 20, left: 60, ratio: 0.25, ready: false })
    expect(goalProgress(80, 200)).toMatchObject({ left: 0, ratio: 1, ready: true })
    expect(goalProgress(80, -5)).toMatchObject({ have: 0, left: 80 })
    expect(goalProgress(80, Number.NaN)).toMatchObject({ have: 0, left: 80 })
  })

  it('saving goals: price decides the slot, so one item never sits in both', () => {
    expect(goalSlotOf(BIG_GOAL_MIN - 1)).toBe('small')
    expect(goalSlotOf(BIG_GOAL_MIN)).toBe('big')
    expect(goalPrice('star-lamp')).toBe(30)
    expect(goalPrice('aquarium')).toBe(120)
    expect(goalPrice('nope')).toBeNull()
    let state = setGoal(EMPTY_MARKET, 'star-lamp')
    state = setGoal(state, 'treasure')
    expect(state.goals).toEqual({ small: 'star-lamp', big: 'treasure' })
    // 같은 칸의 다른 물건은 바꿔 끼운다 · 같은 것을 다시 누르면 비운다
    expect(setGoal(state, 'sun-rug').goals).toEqual({ small: 'sun-rug', big: 'treasure' })
    expect(setGoal(state, 'treasure').goals).toEqual({ small: 'star-lamp', big: null })
    expect(setGoal(state, 'nope')).toBe(state)
    expect(clearGoal(state, 'small').goals).toEqual({ small: null, big: 'treasure' })
    expect(clearGoal(EMPTY_MARKET, 'big')).toBe(EMPTY_MARKET)
  })

  it('migrates the old wish and dream keys into the two goal slots', () => {
    // 찜(작은 값) + 꿈(큰 값) → 두 칸
    expect(cleanMarket({ wish: 'star-lamp', dream: 'word-globe' }).goals).toEqual({ small: 'star-lamp', big: 'word-globe' })
    // 찜과 꿈이 같은 물건(보석 보관함)이면 값에 맞는 한 칸에만 들어간다
    expect(cleanMarket({ wish: 'treasure', dream: 'treasure' }).goals).toEqual({ small: null, big: 'treasure' })
    // 둘 다 큰 값이면 큰 칸은 꿈이 먼저
    expect(cleanMarket({ wish: 'crown', dream: 'aquarium' }).goals).toEqual({ small: null, big: 'aquarium' })
    // 둘 다 작은 값이면 작은 칸은 찜이 먼저
    expect(cleanMarket({ wish: 'star-lamp', dream: 'sun-rug' }).goals).toEqual({ small: 'star-lamp', big: null })
    // 예전 목록 저장(wishes 배열 · wish 배열)은 첫 번째 아는 꾸미기
    expect(cleanMarket({ wishes: ['nope', 'crown', 'hat'] }).goals).toEqual({ small: null, big: 'crown' })
    expect(cleanMarket({ wish: ['star-lamp', 'crown'] }).goals).toEqual({ small: 'star-lamp', big: null })
    // 새 goals 가 있으면 예전 키는 다시 읽지 않는다(서버 합치기로 남은 wish 가 되살아나지 않게) · 칸에 안 맞는 값은 버린다
    expect(cleanMarket({ wish: 'star-lamp', goals: { small: null, big: null } }).goals).toEqual({ small: null, big: null })
    expect(cleanMarket({ goals: { small: 'treasure', big: 'treasure' } }).goals).toEqual({ small: null, big: 'treasure' })
    expect(cleanMarket({ goals: { small: 'sun-rug', big: 'nope' } }).goals).toEqual({ small: 'sun-rug', big: null })
    // 저장 → 다시 읽기가 같은 값
    const saved = cleanMarket({ wish: 'star-lamp', dream: 'word-globe' })
    expect(cleanMarket(JSON.parse(JSON.stringify(saved)))).toEqual(saved)
    expect('wish' in saved || 'dream' in saved).toBe(false)
  })

  it('daily pick is deterministic and independent of list order', () => {
    const items: ShopItem[] = [
      { id: 'crown', price: 160, affordable: false },
      { id: 'star-lamp', price: 30, affordable: true },
      { id: 'note-mobile', price: 80, affordable: false },
    ]
    for (let day = 20000; day < 20030; day++) {
      expect(dailyPick(items, day)).toEqual(dailyPick([...items].reverse(), day))
    }
    const picks = new Set(Array.from({ length: 30 }, (_, i) => dailyPick(items, 20000 + i)!.id))
    expect(picks.size).toBeGreaterThan(1)
    expect(dailyPick([], 1)).toBeNull()
  })

  it('cleans saved values', () => {
    expect(cleanMarket(null)).toEqual(EMPTY_MARKET)
    expect(cleanMarket({ soldFlowers: { daisy: 2, nope: 3, rose: -1 }, soldSouvenirs: [1, 1, 'x', 0], gifts: [{ seed: 'tulip', companionId: 'a', day: 3 }, { seed: 'x' }], wish: 'nope' }))
      .toEqual({ soldFlowers: { daisy: 2 }, soldSouvenirs: [1], gifts: [{ seed: 'tulip', companionId: 'a', day: 3 }], goals: { small: null, big: null } })
  })
})

/* ── E10 주문서가 진짜 영어 판단: 이름 주문 문장 · 두 주문 다름 · 옛 기록 금화 불변 ───────────── */
describe('E10 — 기념품 주문은 이름을 영어로 말하고, 큰·쉬운 주문은 같은 요구가 아니며, 옛 기록 금화는 그대로', () => {
  const ALL = PLACES.flatMap(place => place.souvenirs.map(item => ({ place: place.id, item })))
  const START = orderWindowStart(20_400)
  const windows = Array.from({ length: 360 }, (_, i) => START + i * ORDER_WINDOW)
  const souvenirDays = windows.filter(day => owlOrder(day).kind === 'souvenir')
  const NONE = Object.fromEntries(SEEDS.map(seed => [seed.id, 0])) as Record<SeedId, number>
  const album = (...kinds: string[]): TripState => ({ trip: null, album: kinds.map((id, i): AlbumCard => {
    const place = ALL.find(entry => entry.item.id === id)!.place
    return { place, companionId: 'c', souvenir: id, souvenirId: id, en: 'a', ko: 'a', n: i + 1 }
  }) })

  it('이름 주문 문장: 어떤 기념품이든 그 영어 이름을 부른다(「Can I have one conch horn?」 꼴 · 쉬운 주문은 「a/an + 이름」)', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(50)
    for (const { item } of ALL) {
      const held = heldSouvenirs(EMPTY_MARKET, album(item.id))
      const one = souvenirNoun(item.en, false)
      const mainLines = [`One ${one}, please.`, `Can I have one ${one}?`, `I would like one ${one}.`]
      for (const day of souvenirDays.slice(0, 6)) {
        const order = owlOrder(day, held)
        expect(order).toMatchObject({ kind: 'souvenir', souvenirId: item.id, count: 1, korean: `${item.name} 1개 주세요.` })
        expect(mainLines).toContain(order.english)
        expect(order.english).not.toContain('souvenir')
      }
      // 꽃 주문 묶음의 쉬운 주문(꽃이 없으면 기념품)은 관사 + 이름
      const flowerDay = windows.find(day => owlOrder(day).kind === 'flower')!
      const easy = easyOrder(flowerDay, NONE, held)!
      expect([`May I have ${item.en}, please?`, `Do you have ${item.en}?`, `I am looking for ${item.en}.`]).toContain(easy.english)
      expect(easy).toMatchObject({ souvenirId: item.id, korean: `${item.name} 하나 주세요.` })
    }
  })

  it('고를 보기에 다른 기념품이 섞인다 — 한 종류만 가져도 보기 3개, 정답 하나, 같은 곳 기념품이 먼저 섞인다', () => {
    for (const { place, item } of ALL) {
      const held = heldSouvenirs(EMPTY_MARKET, album(item.id))
      const order = owlOrder(souvenirDays[0], held)
      const choices = souvenirChoices(order, held)
      expect(choices.length).toBe(SOUVENIR_CHOICES)
      expect(new Set(choices.map(choice => choice.id)).size).toBe(choices.length)
      expect(choices.filter(choice => choice.id === item.id)).toEqual([{ id: item.id, first: 1 }])
      // 안 가진 보기는 앨범 순번이 없고 주문과 다른 종류 — 같은 곳의 다른 기념품
      const others = choices.filter(choice => choice.id !== item.id)
      expect(others.every(choice => choice.first === null)).toBe(true)
      const samePlace = new Set(PLACES.find(entry => entry.id === place)!.souvenirs.map(entry => entry.id))
      expect(others.every(choice => samePlace.has(choice.id))).toBe(true)
      // 같은 주문이면 같은 순서(결정적)
      expect(souvenirChoices(order, held)).toEqual(choices)
    }
    // 정답 자리가 늘 첫 칸은 아니다
    const held = heldSouvenirs(EMPTY_MARKET, album('sound-shell'))
    const spots = new Set(souvenirDays.map(day => souvenirChoices(owlOrder(day, held), held).findIndex(choice => choice.id === 'sound-shell')))
    expect(spots.size).toBeGreaterThan(1)
    // 여러 종류를 가졌으면 가진 종류가 모두 보기(내면 그 기념품을 낸다)
    const many = heldSouvenirs(EMPTY_MARKET, album('sound-shell', 'tiny-key', 'star-piece', 'fossil'))
    const wide = souvenirChoices(owlOrder(souvenirDays[0], many), many)
    expect(wide.map(choice => choice.id).sort()).toEqual(['fossil', 'sound-shell', 'star-piece', 'tiny-key'])
    // 종류를 모르는 예전 주문(아무 기념품)은 가진 것만
    expect(souvenirChoices({ day: souvenirDays[0], slot: 'main', souvenirId: null }, held)).toEqual([{ id: 'sound-shell', first: 1 }])
  })

  it('두 주문 다름: 같은 사흘에 큰 주문과 쉬운 주문은 같은 종류(같은 꽃 · 같은 기념품 · 둘 다 「아무 기념품」)를 요구하지 않는다', () => {
    const flowerSets: Record<SeedId, number>[] = [
      NONE,
      ...SEEDS.map(seed => ({ ...NONE, [seed.id]: 3 })),
      { ...NONE, daisy: 2, tulip: 1 },
      Object.fromEntries(SEEDS.map(seed => [seed.id, 2])) as Record<SeedId, number>,
    ]
    const souvenirSets: (readonly HeldSouvenir[] | readonly number[])[] = [
      [], [1], [1, 2],
      heldSouvenirs(EMPTY_MARKET, album('sound-shell')),
      heldSouvenirs(EMPTY_MARKET, album('sound-shell', 'sound-shell')),
      heldSouvenirs(EMPTY_MARKET, album('sound-shell', 'tiny-key')),
      heldSouvenirs(EMPTY_MARKET, album('sound-shell', 'sound-shell', 'tiny-key', 'fossil')),
    ]
    let pairs = 0
    for (const day of windows.slice(0, 120)) {
      for (const left of flowerSets) {
        for (const souvenirs of souvenirSets) {
          const easy = easyOrder(day, left, souvenirs)
          if (!easy) continue
          const named = souvenirs.length > 0 && typeof souvenirs[0] === 'object'
          const main = owlOrder(day, named ? souvenirs as readonly HeldSouvenir[] : souvenirs.length)
          pairs += 1
          expect(easy.english).not.toBe(main.english)
          if (easy.kind === 'flower' && main.kind === 'flower') expect(easy.seed).not.toBe(main.seed)
          if (easy.kind === 'souvenir' && main.kind === 'souvenir') {
            expect(easy.souvenirId).not.toBeNull()
            expect(main.souvenirId).not.toBeNull()
            expect(easy.souvenirId).not.toBe(main.souvenirId)
          }
          // 쉬운 주문은 늘 가진 것으로 바로 채울 수 있다
          if (easy.kind === 'flower') expect(left[easy.seed!]).toBeGreaterThanOrEqual(easy.count)
        }
      }
    }
    expect(pairs).toBeGreaterThan(5000)
  })

  it('옛 기록 금화 불변: 이름 없는 예전 기념품·꽃 기록은 예전 값(하루짜리 4+3 · 큰 4+6 · 쉬운 4+2 · 꽃 판 값+보너스) 그대로', () => {
    expect(SOUVENIR_PRICE).toBe(4)
    const D = orderWindowStart(20_100)
    const saved = {
      soldFlowers: {}, soldSouvenirs: [], gifts: [],
      orders: [
        { day: 20_000, count: 1, souvenir: 2 },
        { day: D, slot: 'main', count: 1, souvenir: 3 },
        { day: D, slot: 'easy', count: 1, souvenir: 4 },
        { day: D + ORDER_WINDOW, slot: 'main', seed: 'daisy', count: 2 },
      ],
    }
    const vase: GardenState = { ...EMPTY_GARDEN, vase: ['daisy', 'daisy'] }
    const state = cleanMarket(JSON.parse(JSON.stringify(saved)))
    // 예전 기록에는 이름(want)·수가 생기지 않는다
    expect(state.orders).toEqual(saved.orders)
    const expected = (4 + 3) + (4 + 6) + (4 + 2) + (2 * flowerSellPrice('daisy') + 6)
    expect(orderEarned(state, vase)).toBe(expected)
    expect(marketEarned(state, vase)).toBe(expected)
    // 장부 고정 · 다시 읽기를 거쳐도 같다
    const locked = lockIncome(state, vase)
    expect(marketEarned(locked, vase)).toBe(expected)
    expect(marketEarned(cleanMarket(JSON.parse(JSON.stringify(locked))), vase)).toBe(expected)
    // 예전 기록으로 다시 만든 주문은 예전 문장(아무 기념품)과 예전 금화
    const legacy = orderFromRecord(state.orders![0])!
    expect(legacy).toMatchObject({ kind: 'souvenir', souvenirId: null, count: 1, reward: SOUVENIR_PRICE + 6 })
    expect(legacy.english).toContain('souvenir')
    expect(orderFromRecord(state.orders![2])).toMatchObject({ souvenirId: null, reward: 4 + 2 })
    // 예전 기록으로 낸 기념품은 남은 것에서 빠지고, 그 묶음 큰 주문은 이미 낸 것
    const trips = album('sound-shell', 'tiny-key', 'star-piece', 'fossil')
    expect(heldSouvenirs(state, trips).map(item => item.n)).toEqual([1])
    expect(checkOrder(state, vase, trips, owlOrder(D + 1, heldSouvenirs(state, trips)), { souvenir: 1 })).toBe('done')
  })
})
