// apps/web/src/lib/play-world/friends/__tests__/books-goods.test.ts
// 63차 친구 책 · 빛조각 · 굿즈 뼈대 + 걷기 셈(섬 6까지 가면 빛조각 · 굿즈 얼마)
import { beforeEach, describe, expect, it } from 'vitest'
import { BOOK_PAGES, bookFinished, canTurn, joinedLevels, makeBook, passPage, pickOnPage, questionPages, readBooks } from '../books'
import { BAG_SLOTS, buy, cabinShelves, earnedShards, goodsCatalog, heldShards, place, readGoods, shopShelf, SHOP_SIZE, toggleBag, walkTo, DEFAULT_WALK } from '../goods'
import { ROSTER } from '../roster'

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null } setItem(k: string, v: string) { this.m.set(k, v) } }
let mem: Mem
beforeEach(() => { mem = new Mem() })
const friend = { level: 1, island: 1, id: 'word-friend-01', name: 'Momo' }
const words = ['sun', 'moon', 'star', 'rain', 'book']

describe('friend book', () => {
  it('island page counts, meet page first, choices shuffled and contain the answer', () => {
    const b = makeBook(friend, words)
    expect(b.pages).toHaveLength(BOOK_PAGES[0])
    expect(b.pages[0].kind).toBe('meet')
    for (const p of b.pages) if (p.kind === 'question') { expect(p.choices).toContain(p.answer); expect(new Set(p.choices).size).toBe(3) }
    const orders = b.pages.flatMap(p => (p.kind === 'question' ? [p.choices.indexOf(p.answer)] : []))
    expect(new Set(orders).size).toBeGreaterThan(1)
    expect(makeBook({ ...friend, island: 6, level: 26 }, words).pages).toHaveLength(16)
  })
  it('page flipping alone never finishes; a wrong pick gives help but no pass', () => {
    const b = makeBook(friend, words), q = b.pages[1]
    expect(canTurn(b.pages[0], [])).toBe(true)
    expect(canTurn(q, [])).toBe(false)
    if (q.kind !== 'question') throw new Error('question')
    const wrong = q.choices.find(c => c !== q.answer)!
    expect(pickOnPage(q, wrong)).toEqual({ passed: false, help: q.answer })
    expect(bookFinished(b, [0])).toBe(false)
    expect(passPage(mem, 'c', b, 0).finishedNow).toBe(false) // 만남 쪽은 지남이 아니다
    expect(readBooks(mem, 'c').done).toEqual([])
  })
  it('passing every question joins the friend once; re-reading does not finish again', () => {
    const b = makeBook(friend, words), qs = questionPages(b)
    const results = qs.map(i => passPage(mem, 'c', b, i).finishedNow)
    expect(results.filter(Boolean)).toHaveLength(1)
    expect(results.at(-1)).toBe(true)
    expect(passPage(mem, 'c', b, qs[0]).finishedNow).toBe(false)
    expect(joinedLevels([1, 2], readBooks(mem, 'c'))).toEqual([1])
  })
  it('a book with too few words cannot be finished (no empty join)', () => {
    expect(bookFinished(makeBook(friend, ['sun']), [])).toBe(false)
  })
})

describe('light shards and goods', () => {
  it('shards only from achievements (§3 values)', () => {
    expect(earnedShards({ unitsDone: 1, reviewDays: 1, booksDone: 1, promotionsPassed: 1 })).toBe(2 + 1 + 5 + 10)
    expect(earnedShards({ unitsDone: -4, reviewDays: NaN, booksDone: 0, promotionsPassed: 0 })).toBe(0)
  })
  it('catalog: island 1 first batch is 48; all six islands', () => {
    const c = goodsCatalog(ROSTER)
    expect(c.filter(g => g.island === 1)).toHaveLength(48)
    expect(c).toHaveLength(12 + 6 * (5 * 6 + 2 + 4))
    expect(new Set(c.map(g => g.id)).size).toBe(c.length)
  })
  it('shop: six at a time, friend goods only after joining, owned drop out', () => {
    const c = goodsCatalog(ROSTER)
    const before = shopShelf(c, [], 5, [])
    expect(before).toHaveLength(SHOP_SIZE)
    expect(before.every(g => g.friendLevel === undefined)).toBe(true)
    expect(shopShelf(c, [1], 5, c.filter(g => g.hero || g.kind === 'prop').map(g => g.id)).every(g => g.friendLevel === 1)).toBe(true)
    const first = before[0], bought = buy(mem, 'c', first, before, 100, c)!
    expect(bought.owned).toEqual([first.id])
    expect(shopShelf(c, [], 5, bought.owned).some(g => g.id === first.id)).toBe(false)
    expect(buy(mem, 'c', first, before, 100, c)).toBeNull() // 겹침 없음
    expect(heldShards(100, c, bought.owned)).toBe(100 - first.price)
    expect(buy(mem, 'c', before[1], before, first.price, c)).toBeNull() // 넉넉하지 않음
  })
  it('bag holds three; cabin puts display goods on shelves and posters on the wall', () => {
    const c = goodsCatalog(ROSTER), bagGoods = c.filter(g => g.kind === 'badge' || g.kind === 'keyring' || g.kind === 'prop').slice(0, 4)
    const stand = c.find(g => g.kind === 'stand')!, poster = c.find(g => g.kind === 'poster')!
    mem.setItem('everyen-play-goods:c', JSON.stringify({ owned: [...bagGoods, stand, poster].map(g => g.id) }))
    for (const g of bagGoods) toggleBag(mem, 'c', g)
    expect(readGoods(mem, 'c').bag).toHaveLength(BAG_SLOTS)
    expect(place(mem, 'c', 'wall-1', stand, 0).cabin['wall-1']).toBeUndefined()
    expect(place(mem, 'c', 'shelf-1-1', stand, 0).cabin['shelf-1-1']).toBe(stand.id)
    expect(place(mem, 'c', 'wall-1', poster, 0).cabin['wall-1']).toBe(poster.id)
    expect(place(mem, 'c', 'shelf-2-1', stand, 0).cabin['shelf-2-1']).toBeUndefined() // 선반 한 단뿐
    expect([cabinShelves(0), cabinShelves(10), cabinShelves(25)]).toEqual([1, 2, 3])
  })
})

describe('walk: finishing island 6 (64차 빛조각 값 · 읽은 양 · 시간 · 들어온 날은 셈에 없다)', () => {
  const show = (name: string, r: ReturnType<typeof walkTo>) => console.info(`walk island 6 end · ${name}`, JSON.stringify({ earned: r.earned, spent: r.spent, held: r.held, owned: r.owned, unlocked: r.unlocked, share: Math.round(r.ownedShare * 1000) / 10, byKind: r.byKind }))
  it('daily review recall: owns 60–70% of the goods unlocked by then', () => {
    const r = walkTo(30, ROSTER)
    show('daily review', r)
    // 유닛 180 × 2 + 복습 899일 × 1 + 책 30 × 5 + 승급 29 × 10
    expect(r.earned).toBe(360 + 899 + 150 + 290)
    expect(r.ownedShare).toBeGreaterThanOrEqual(0.6)
    expect(r.ownedShare).toBeLessThanOrEqual(0.7)
    expect(r.held).toBeGreaterThanOrEqual(0)
    expect(r.byKind['big-figure'] ?? 0).toBeGreaterThan(0)
  })
  it('review every other day: in between', () => {
    const daily = walkTo(30, ROSTER), none = walkTo(30, ROSTER, { ...DEFAULT_WALK, reviewShare: 0 }), r = walkTo(30, ROSTER, { ...DEFAULT_WALK, reviewShare: 0.5 })
    show('every other day', r)
    expect(r.ownedShare).toBeGreaterThan(none.ownedShare)
    expect(r.ownedShare).toBeLessThan(daily.ownedShare)
    expect(r.ownedShare).toBeGreaterThanOrEqual(0.4)
    expect(r.ownedShare).toBeLessThanOrEqual(0.55)
  })
  it('no review recall: about 30%', () => {
    const r = walkTo(30, ROSTER, { ...DEFAULT_WALK, reviewShare: 0 })
    show('no review', r)
    expect(r.earned).toBe(360 + 150 + 290)
    expect(r.ownedShare).toBeGreaterThanOrEqual(0.25)
    expect(r.ownedShare).toBeLessThanOrEqual(0.35)
  })
})
