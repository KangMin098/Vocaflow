// apps/web/src/lib/play-content/__tests__/market-souvenir-order.test.ts
// 기념품 주문(Round 9 결함 2): 주문 문장이 아이가 가진 기념품 종류를 영어로 부르고, 맞는 종류를 내야 납품된다.
// 쉬운 주문 = 이름만(a/an · 수 낱말 없음) · 큰 주문 = 이름 + 수(one/two — two 는 같은 종류를 둘 가졌을 때만).
// 다른 종류는 'wrong-kind'(벌칙 없음) · 가진 것 밖의 주문 없음 · 수입 장부(lockIncome · orderFloor)와 지갑 증가는 주문서 금화와 같다.
import { describe, expect, it } from 'vitest'
import { EMPTY_GARDEN, SEEDS, type SeedId } from '../garden'
import { SOUVENIR_PRICE, type AlbumCard, type TripState } from '../expedition'
import {
  checkOrder, cleanMarket, deliverOrder, EASY_ORDER_BONUS, easyOrder, EMPTY_MARKET, heldKinds, heldSouvenirs, lockIncome, MAIN_ORDER_BONUS,
  marketEarned, ORDER_WINDOW, orderEarned, orderFromRecord, orderWindowStart, owlOrder, sellSouvenir, souvenirNoun, souvenirsLeft, type HeldSouvenir,
} from '../market'

const card = (n: number, place: AlbumCard['place'], souvenirId: string): AlbumCard => ({ place, companionId: 'c', souvenir: souvenirId, souvenirId, en: 'a', ko: 'a', n })
const NONE = Object.fromEntries(SEEDS.map(seed => [seed.id, 0])) as Record<SeedId, number>
const NUMBER = /\b(one|two|three|One|Two|Three)\b/
const START = orderWindowStart(20_400)
const souvenirDays = Array.from({ length: 600 }, (_, i) => START + i * ORDER_WINDOW).filter(day => owlOrder(day).kind === 'souvenir')

/** 소리 조개껍데기(1) · 작은 열쇠(2) · 별 조각(3) — 종류마다 하나씩 */
const mixed: TripState = { trip: null, album: [card(1, 'sound-beach', 'sound-shell'), card(2, 'story-castle', 'tiny-key'), card(3, 'star-sky', 'star-piece')] }
/** 소리 조개껍데기 두 개 + 작은 열쇠 하나 */
const pair: TripState = { trip: null, album: [card(1, 'sound-beach', 'sound-shell'), card(2, 'sound-beach', 'sound-shell'), card(3, 'story-castle', 'tiny-key')] }

describe('기념품 주문 — 가진 기념품을 영어 이름으로', () => {
  it('가진 기념품을 종류와 함께 읽고(판 것·낸 것 제외), 종류별로 센다', () => {
    expect(heldSouvenirs(EMPTY_MARKET, pair)).toEqual([{ n: 1, id: 'sound-shell' }, { n: 2, id: 'sound-shell' }, { n: 3, id: 'tiny-key' }])
    expect(heldKinds(heldSouvenirs(EMPTY_MARKET, pair))).toEqual([{ id: 'sound-shell', first: 1, count: 2 }, { id: 'tiny-key', first: 3, count: 1 }])
    const sold = sellSouvenir(EMPTY_MARKET, pair, 1)
    expect(heldSouvenirs(sold, pair)).toEqual([{ n: 2, id: 'sound-shell' }, { n: 3, id: 'tiny-key' }])
    // 옛 카드(souvenirId 없음)는 그 곳의 처음 기념품
    const old: TripState = { trip: null, album: [{ place: 'word-forest', companionId: 'c', souvenir: '낱말 나뭇잎', en: 'a', ko: 'a', n: 4 }] }
    expect(heldSouvenirs(EMPTY_MARKET, old)).toEqual([{ n: 4, id: 'word-leaf' }])
  })

  it('복수형 이름: shells · leaves · boxes · glories · pieces of chalk', () => {
    expect(souvenirNoun('a sound shell', true)).toBe('sound shells')
    expect(souvenirNoun('a word leaf', true)).toBe('word leaves')
    expect(souvenirNoun('a music box', true)).toBe('music boxes')
    expect(souvenirNoun('a morning glory', true)).toBe('morning glories')
    expect(souvenirNoun('a piece of chalk', true)).toBe('pieces of chalk')
    expect(souvenirNoun('an echo stone', false)).toBe('echo stone')
  })

  it('큰 주문은 가진 종류 하나를 이름 + 수로 부른다 — 가진 것 밖의 종류·수는 부르지 않는다', () => {
    expect(souvenirDays.length).toBeGreaterThan(20)
    const held = heldSouvenirs(EMPTY_MARKET, mixed)
    const asked = new Set<string>()
    for (const day of souvenirDays) {
      const order = owlOrder(day, held)
      expect(order).toMatchObject({ kind: 'souvenir', slot: 'main', count: 1 })
      expect(['sound-shell', 'tiny-key', 'star-piece']).toContain(order.souvenirId)
      expect(order.english).toMatch(NUMBER)
      expect(order.english).toMatch(/^[A-Z][A-Za-z ,']+[.?]$/)
      expect(order.reward).toBe(SOUVENIR_PRICE + MAIN_ORDER_BONUS)
      asked.add(order.souvenirId!)
      // 묶음 안에서는 같은 주문
      for (let i = 0; i < ORDER_WINDOW; i++) expect(owlOrder(day + i, held)).toEqual(order)
    }
    expect(asked.size).toBe(3)
    // 기념품이 없으면 예전처럼 같은 묶음의 꽃 주문
    for (const day of souvenirDays.slice(0, 10)) expect(owlOrder(day, [])).toEqual(owlOrder(day, 0))
    // 종류를 모르는 예전 호출은 예전 주문(아무 기념품이나)
    expect(owlOrder(souvenirDays[0], 2)).toMatchObject({ kind: 'souvenir', souvenirId: null, english: expect.stringContaining('souvenir') })
  })

  it('two 는 같은 종류를 둘 이상 가졌을 때만 — 하나씩이면 늘 one', () => {
    const held = heldSouvenirs(EMPTY_MARKET, pair)
    const counts = souvenirDays.map(day => owlOrder(day, held)).filter(order => order.souvenirId === 'sound-shell').map(order => order.count)
    expect(counts).toContain(1)
    expect(counts).toContain(2)
    for (const day of souvenirDays) {
      const order = owlOrder(day, held)
      if (order.souvenirId === 'tiny-key') expect(order.count).toBe(1)
      if (order.count === 2) {
        expect(order.english).toMatch(/\b(two|Two) sound shells\b/)
        expect(order.reward).toBe(2 * SOUVENIR_PRICE + MAIN_ORDER_BONUS)
        expect(order.korean).toBe('소리 조개껍데기 2개 주세요.')
      }
    }
  })

  it('쉬운 주문은 이름만(수 낱말 없음) — 큰 주문과 다른 문장·다른 종류', () => {
    const held = heldSouvenirs(EMPTY_MARKET, mixed)
    for (const day of souvenirDays) {
      const main = owlOrder(day, held)
      const easy = easyOrder(day, NONE, held)!
      expect(easy).toMatchObject({ kind: 'souvenir', slot: 'easy', count: 1, reward: SOUVENIR_PRICE + EASY_ORDER_BONUS })
      expect(easy.english).not.toMatch(NUMBER)
      expect(easy.english).toMatch(/\b(a|an) /)
      expect(easy.english).not.toBe(main.english)
      expect(easy.souvenirId).not.toBe(main.souvenirId)
      expect(['sound-shell', 'tiny-key', 'star-piece']).toContain(easy.souvenirId)
      expect(easy.korean).toMatch(/하나 주세요\.$/)
    }
    // 꽃 주문 묶음에서도 기념품 쉬운 주문은 가진 종류만
    const flowerDay = Array.from({ length: 60 }, (_, i) => START + i * ORDER_WINDOW).find(day => owlOrder(day).kind === 'flower')!
    expect(['sound-shell', 'tiny-key', 'star-piece']).toContain(easyOrder(flowerDay, NONE, held)?.souvenirId)
  })

  it('큰 주문에 낼 몫을 빼면 남는 종류가 없을 때는 쉬운 기념품 주문을 내지 않는다(못 들어줄 주문 없음)', () => {
    const one: TripState = { trip: null, album: [card(1, 'sound-beach', 'sound-shell')] }
    const held = heldSouvenirs(EMPTY_MARKET, one)
    for (const day of souvenirDays) {
      expect(owlOrder(day, held)).toMatchObject({ souvenirId: 'sound-shell', count: 1 })
      expect(easyOrder(day, NONE, held)).toBeNull()
    }
  })

  it("다른 기념품을 내면 'wrong-kind' — 벌칙 없이 그대로, 맞는 종류를 내면 납품되고 금화가 주문서만큼 는다", () => {
    const held = heldSouvenirs(EMPTY_MARKET, mixed)
    const day = souvenirDays.find(d => owlOrder(d, held).souvenirId === 'sound-shell')!
    const order = owlOrder(day, held)
    expect(order.english).toMatch(/sound shell/)
    for (const wrong of [2, 3]) {
      expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, order, { souvenir: wrong, count: 1 })).toBe('wrong-kind')
      expect(deliverOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, order, { souvenir: wrong, count: 1 })).toBe(EMPTY_MARKET)
    }
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, order, { seed: 'daisy', count: 1 })).toBe('wrong-kind')
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, order, { souvenir: 1, count: 2 })).toBe('wrong-count')
    // 이미 판 조개껍데기면 맞는 종류라도 모자라다
    expect(checkOrder(sellSouvenir(EMPTY_MARKET, mixed, 1), EMPTY_GARDEN, mixed, order, { souvenir: 1, count: 1 })).toBe('not-enough')
    const done = deliverOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, order, { souvenir: 1, count: 1 })
    expect(done.orders).toEqual([{ day: order.day, slot: 'main', count: 1, souvenir: 1, want: 'sound-shell' }])
    expect(marketEarned(done) - marketEarned(EMPTY_MARKET)).toBe(order.reward)
    expect(souvenirsLeft(done, mixed)).toEqual([2, 3])
    expect(orderFromRecord(done.orders![0])).toMatchObject({ english: order.english, korean: order.korean })
    expect(checkOrder(done, EMPTY_GARDEN, mixed, order, { souvenir: 1, count: 1 })).toBe('done')
  })

  it('쉬운 주문도 이름으로 부른 종류만 받는다', () => {
    const held = heldSouvenirs(EMPTY_MARKET, mixed)
    const easy = easyOrder(souvenirDays[0], NONE, held)!
    const right = held.find(item => item.id === easy.souvenirId)!.n
    const wrong = held.find(item => item.id !== easy.souvenirId)!.n
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, easy, { souvenir: wrong })).toBe('wrong-kind')
    const done = deliverOrder(EMPTY_MARKET, EMPTY_GARDEN, mixed, easy, { souvenir: right })
    expect(done.orders).toEqual([{ day: easy.day, slot: 'easy', count: 1, souvenir: right, want: easy.souvenirId }])
    expect(orderFromRecord(done.orders![0])).toMatchObject({ english: easy.english, korean: easy.korean })
    expect(marketEarned(done)).toBe(SOUVENIR_PRICE + EASY_ORDER_BONUS)
  })

  it('두 개짜리 큰 주문: 같은 종류 둘을 내고, 지갑·장부는 주문서 금화만큼만 오르며 다시 읽어도 줄지 않는다', () => {
    const held = heldSouvenirs(EMPTY_MARKET, pair)
    const order = souvenirDays.map(day => owlOrder(day, held)).find(entry => entry.count === 2)!
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, pair, order, { souvenir: 1, count: 1 })).toBe('wrong-count')
    expect(checkOrder(EMPTY_MARKET, EMPTY_GARDEN, pair, order, { souvenir: 3, count: 2 })).toBe('wrong-kind')
    // 하나를 먼저 팔면 둘이 모자라다
    expect(checkOrder(sellSouvenir(EMPTY_MARKET, pair, 2), EMPTY_GARDEN, pair, order, { souvenir: 1, count: 2 })).toBe('not-enough')
    const done = deliverOrder(EMPTY_MARKET, EMPTY_GARDEN, pair, order, { souvenir: 1, count: 2 })
    expect(done.orders).toEqual([{ day: order.day, slot: 'main', count: 2, souvenir: 1, want: 'sound-shell' }])
    expect(souvenirsLeft(done, pair)).toEqual([3])
    expect(marketEarned(done) - marketEarned(EMPTY_MARKET)).toBe(2 * SOUVENIR_PRICE + MAIN_ORDER_BONUS)
    // 장부 바닥은 주문서 몫만(판매 몫을 두 번 세지 않는다) — 다시 고정해도 바뀌지 않는다
    expect(done.orderFloor).toBe(orderEarned(done, EMPTY_GARDEN))
    expect(lockIncome(done, EMPTY_GARDEN)).toBe(done)
    // 저장·다시 읽기: 이름·수가 남고 금화가 그대로
    const loaded = cleanMarket(JSON.parse(JSON.stringify(done)))
    expect(loaded.orders).toEqual(done.orders)
    expect(marketEarned(loaded)).toBe(marketEarned(done))
    expect(orderFromRecord(loaded.orders![0])).toMatchObject({ english: order.english, count: 2 })
    // 낸 두 개는 다시 팔 수 없다
    expect(sellSouvenir(done, pair, 2)).toBe(done)
  })

  it('저장값의 모르는 기념품 이름·수는 버린다(예전 기록처럼 하나로)', () => {
    const loaded = cleanMarket({ orders: [{ day: 9, slot: 'main', souvenir: 4, count: 2, want: 'nope' }, { day: 12, slot: 'main', souvenir: 5, count: 7, want: 'tiny-key' }] })
    expect(loaded.orders).toEqual([{ day: 9, slot: 'main', souvenir: 4, count: 1 }, { day: 12, slot: 'main', souvenir: 5, count: 1, want: 'tiny-key' }])
  })

  it('가진 기념품 목록을 넘겨도 꽃 주문 묶음은 그대로다', () => {
    const held: HeldSouvenir[] = heldSouvenirs(EMPTY_MARKET, mixed)
    for (let i = 0; i < 60; i++) {
      const day = START + i * ORDER_WINDOW
      if (owlOrder(day).kind === 'flower') expect(owlOrder(day, held)).toEqual(owlOrder(day))
    }
  })
})
