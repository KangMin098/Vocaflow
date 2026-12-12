// apps/web/src/lib/play-content/__tests__/pet-care.test.ts
import { describe, expect, it } from 'vitest'
import { appendCare, careRecordId, CARE_HEARTS, CARE_ITEMS, CARE_LOG_MAX, careHeartsLabel, careSpent, careToSave, careTotalSpent, cleanCare, cleanCareStore, EMPTY_CARE, moodToday, ownedToys, type CareId, type CareStore } from '../pet-care'
import { coinBalance } from '../coins'
import { MOOD_BUBBLE } from '../companion-mood'
import { mergeValue } from '../hub-sync'
import type { PlayGrowth } from '../growth'

const g = (plays: number): PlayGrowth => {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0 }
}
const price = (id: CareId) => CARE_ITEMS.find(item => item.id === id)!.price
/** 저장 → 읽기 한 바퀴(기기 저장소를 흉내) */
const roundTrip = (store: CareStore) => cleanCareStore(JSON.parse(JSON.stringify(careToSave(store))))

describe('동료 돌보기 — 금화로 주고, 하트는 오르기만(벌 없음)', () => {
  it('오늘 돌봄 수만큼 하트가 차고, 간식+장난감이면 +1, 최대 4', () => {
    expect(moodToday([], 10)).toBe(0)
    expect(moodToday([{ item: 'cookie', day: 10 }], 10)).toBe(1)
    expect(moodToday([{ item: 'cookie', day: 10 }, { item: 'ball', day: 10 }], 10)).toBe(3)
    expect(moodToday(Array.from({ length: 9 }, () => ({ item: 'cookie' as const, day: 10 })), 10)).toBe(CARE_HEARTS)
  })

  it('다음 날은 빈 하트로 돌아갈 뿐 음수가 되지 않는다', () => {
    expect(moodToday([{ item: 'cake', day: 9 }], 10)).toBe(0)
  })

  it('쓴 금화는 잔액에서 빠진다', () => {
    const records = [{ item: 'cookie' as const, day: 1 }, { item: 'wand' as const, day: 1 }]
    expect(careSpent(records)).toBe(30)
    expect(coinBalance(g(100), [], careSpent(records))).toBe(70)
  })

  it('저장값 정리', () => {
    expect(cleanCare([{ item: 'cookie', day: 1 }, { item: 'nope', day: 1 }, { item: 'ball', day: 1.5 }, 'x'])).toEqual([{ item: 'cookie', day: 1, n: 0 }])
    expect(cleanCareStore(null)).toEqual(EMPTY_CARE)
    expect(cleanCareStore({ log: 'x', cut: -3, foldedCoins: 'a', toys: ['cookie', 'ball', 'nope'] })).toEqual({ log: [], cut: 0, foldedCoins: 0, toys: ['ball'] })
  })
})

describe('돌봄 기록을 덜어 내도 쓴 금화는 줄지 않는다(201번째 돌봄부터 금화가 되살아나던 문제)', () => {
  it('케이크가 덜어 나가는 순간 쿠키를 사도 잔액은 쿠키값만큼만 준다', () => {
    let store: CareStore = EMPTY_CARE
    store = roundTrip(appendCare(store, { item: 'cake', day: 1 }))
    for (let i = 1; i < CARE_LOG_MAX; i += 1) store = roundTrip(appendCare(store, { item: 'cookie', day: 2 }))
    expect(store.log).toHaveLength(CARE_LOG_MAX)
    const before = coinBalance(g(10_000), [], careTotalSpent(store))
    // 201번째: 맨 앞 케이크(20)가 기록에서 빠진다 — 예전에는 +15 가 되살아났다
    store = roundTrip(appendCare(store, { item: 'cookie', day: 3 }))
    expect(store.log).toHaveLength(CARE_LOG_MAX)
    expect(store.log.some(record => record.item === 'cake')).toBe(false)
    expect(store.foldedCoins).toBe(price('cake'))
    expect(coinBalance(g(10_000), [], careTotalSpent(store))).toBe(before - price('cookie'))
  })

  it('500번 돌봄 내내 쓴 금화 합은 한 번도 줄지 않고, 실제로 산 값의 합과 같다', () => {
    const order: CareId[] = ['cookie', 'cake', 'berries', 'wand', 'milk', 'ball', 'duck', 'yarn']
    let store: CareStore = EMPTY_CARE
    let paid = 0
    let last = 0
    for (let i = 0; i < 500; i += 1) {
      const item = order[(i * 5) % order.length]
      store = roundTrip(appendCare(store, { item, day: 100 + Math.floor(i / 7) }))
      paid += price(item)
      const total = careTotalSpent(store)
      expect(total).toBeGreaterThanOrEqual(last)
      expect(total).toBe(paid)
      expect(store.log.length).toBeLessThanOrEqual(CARE_LOG_MAX)
      last = total
    }
  })

  it('덜어 낸 기록의 장난감도 계속 「한 번 준 장난감」으로 남는다', () => {
    let store = appendCare(EMPTY_CARE, { item: 'wand', day: 1 })
    for (let i = 0; i < CARE_LOG_MAX + 5; i += 1) store = appendCare(store, { item: 'milk', day: 2 })
    expect(store.log.some(record => record.item === 'wand')).toBe(false)
    expect(ownedToys(store).has('wand')).toBe(true)
    expect(ownedToys(roundTrip(store)).has('wand')).toBe(true)
  })

  it('옛 저장 형식(기록 배열)도 그대로 읽고, 기존 사용자의 쓴 금화는 바뀌지 않는다', () => {
    const legacy = Array.from({ length: CARE_LOG_MAX }, (_, i) => ({ item: i % 2 ? 'cookie' : 'ball', day: 50 + i }))
    const store = cleanCareStore(legacy)
    expect(careTotalSpent(store)).toBe(careSpent(legacy as never))
    expect(store.log.map(record => record.n)).toEqual(legacy.map((_, i) => i))
    // 덜어 낸 적이 없으면 저장도 배열 그대로(예전 화면이 읽을 수 있다)
    expect(Array.isArray(careToSave(store))).toBe(true)
    // 덜어 내면 객체로 바뀌고, 다시 읽어도 합이 같다
    const next = appendCare(store, { item: 'cake', day: 999 })
    expect(Array.isArray(careToSave(next))).toBe(false)
    expect(careTotalSpent(roundTrip(next))).toBe(careSpent(legacy as never) + price('cake'))
  })

  it('두 기기를 합친 배열이 200개를 넘어도 읽을 때 버리지 않고 덜어 내어 합을 지킨다', () => {
    const merged = Array.from({ length: 260 }, (_, i) => ({ item: i % 3 ? 'milk' : 'cake', day: i }))
    const store = cleanCareStore(merged)
    expect(store.log).toHaveLength(CARE_LOG_MAX)
    expect(careTotalSpent(store)).toBe(careSpent(merged as never))
  })

  it('이미 덜어 낸 차례 번호가 다시 들어와도 두 번 세지 않는다', () => {
    let store: CareStore = EMPTY_CARE
    for (let i = 0; i < 5; i += 1) store = appendCare(store, { item: 'cookie', day: i }, 3)
    expect(store.cut).toBe(2)
    const replay = cleanCareStore({ ...store, log: [{ item: 'cookie', day: 0, n: 0 }, { item: 'cookie', day: 1, n: 1 }, ...store.log] }, 3)
    expect(careTotalSpent(replay)).toBe(5 * price('cookie'))
  })

  it('두 기기가 같은 기록에서 따로 돌봐도 서버 합치기 뒤 쓴 금화 합이 정확하다(덜어 낸 금화를 두 번 세지 않는다)', () => {
    let base: CareStore = EMPTY_CARE
    for (let i = 0; i < CARE_LOG_MAX + 3; i += 1) base = appendCare(base, { item: i % 2 ? 'cookie' : 'cake', day: i })
    const baseRaw = JSON.stringify(careToSave(base))
    const a = appendCare(cleanCareStore(JSON.parse(baseRaw)), { item: 'wand', day: 500 })
    const b = appendCare(appendCare(cleanCareStore(JSON.parse(baseRaw)), { item: 'berries', day: 500 }), { item: 'duck', day: 500 })
    const merged = cleanCareStore(JSON.parse(mergeValue(JSON.stringify(careToSave(a)), JSON.stringify(careToSave(b)), baseRaw)))
    expect(careTotalSpent(merged)).toBe(careTotalSpent(base) + price('wand') + price('berries') + price('duck'))
  })
})

describe('하트 줄과 큰 무대 말풍선이 어긋나지 않는다', () => {
  it('하트 줄은 「오늘 받은 돌봄 n/4」 — 기분 낱말을 쓰지 않는다', () => {
    expect(careHeartsLabel(0)).toBe('오늘 받은 돌봄 0/4')
    expect(careHeartsLabel(3)).toBe('오늘 받은 돌봄 3/4')
    expect(careHeartsLabel(9)).toBe('오늘 받은 돌봄 4/4')
    expect(careHeartsLabel(Number.NaN)).toBe('오늘 받은 돌봄 0/4')
    for (let n = 0; n <= CARE_HEARTS; n += 1) {
      const label = careHeartsLabel(n)
      expect(label).not.toMatch(/기분|보통|신남|최고|졸|느긋|배고/)
      for (const bubble of Object.values(MOOD_BUBBLE)) expect(label).not.toContain(bubble)
    }
  })
})

describe('Round 8 (5) — 구매마다 고유 id', () => {
  it('appendCare 는 구매마다 다른 id 를 붙이고, 저장 → 읽기에서 남는다', () => {
    let store: CareStore = EMPTY_CARE
    for (let i = 0; i < 20; i += 1) store = appendCare(store, { item: 'cookie', day: 5 })
    const ids = store.log.map(record => record.id)
    expect(new Set(ids).size).toBe(20)
    expect(ids.every(id => /^[a-z0-9]{16}$/.test(id ?? ''))).toBe(true)
    expect(roundTrip(store).log.map(record => record.id)).toEqual(ids)
    expect(careRecordId()).not.toBe(careRecordId())
  })
  it('같은 id 가 겹쳐 들어오면 하나만 세고, 모양이 틀린 id 는 버리되 기록은 남긴다', () => {
    const store = cleanCareStore([{ item: 'cake', day: 1, n: 0, id: 'abc123def' }, { item: 'cake', day: 1, n: 1, id: 'abc123def' }, { item: 'milk', day: 1, id: 'BAD ID' }])
    expect(careTotalSpent(store)).toBe(price('cake') + price('milk'))
    expect(store.log.map(record => record.id)).toEqual(['abc123def', undefined])
  })
})
