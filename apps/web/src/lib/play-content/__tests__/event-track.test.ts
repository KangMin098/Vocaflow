// apps/web/src/lib/play-content/__tests__/event-track.test.ts
import { describe, expect, it } from 'vitest'
import { cleanShopLog, cleanTrackClaims, migrateTrackKey, nextTierGap, SHOP_DECOR_POOL, SHOP_PRICES, shopKey, stampShop, seasonStamps, rewardLabel, SEASON_EVENTS, seasonCalendar, seasonDaysInWeek, trackCoins, trackKey, trackState, trackThresholds, weekTrack } from '../seasons'
import { DECORATIONS } from '../decorations'

const decor = new Map(DECORATIONS.map(item => [item.id, item]))
const ev = (id: string) => SEASON_EVENTS.find(event => event.id === id)!
const spring = ev('spring')
const winter = ev('winter')

describe('주간 보상 길 — 주마다 5단, 1·2단은 놀이 횟수 · 3·4·5단은 논 날로 열리고 받은 것은 남는다', () => {
  it('횟수 문턱(짧은 주용)은 1번에서 시작해 목표에서 끝나며 단마다 커진다', () => {
    expect(trackThresholds(5)).toEqual([1, 2, 3, 4, 5])
    expect(trackThresholds(6)).toEqual([1, 3, 4, 5, 6])
  })

  it('보통 주: 1·2단 놀이 횟수, 3·4·5단 논 날 2·3·4일 — 한 번 앉아서 끝나지 않는다', () => {
    for (const event of SEASON_EVENTS) for (const week of [1, 2, 9]) {
      const tiers = weekTrack(event, week)
      expect(tiers.map(tier => tier.unit)).toEqual(['plays', 'plays', 'days', 'days', 'days'])
      expect(tiers.map(tier => tier.at)).toEqual([1, Math.ceil(event.goal * 0.6), 2, 3, 4])
      expect(tiers[1].at).toBeGreaterThan(tiers[0].at)
    }
    // 시즌 날이 4일보다 적은 짧은 주(시즌 첫·끝)는 날 문턱을 채울 수 없으니 예전처럼 횟수만
    const short = weekTrack(winter, 1, 3)
    expect(short.map(tier => tier.unit)).toEqual(['plays', 'plays', 'plays', 'plays', 'plays'])
    expect(short.map(tier => tier.at)).toEqual(trackThresholds(winter.goal))
    // 보상은 시즌 날 수와 상관없이 같다(받은 키·금화가 바뀌지 않는다)
    expect(short.map(tier => tier.reward)).toEqual(weekTrack(winter, 1).map(tier => tier.reward))
  })

  it('그 주 안의 시즌 날 수', () => {
    const cal = { startDay: 100, endDay: 120 }
    expect(seasonDaysInWeek(cal, 98)).toBe(5)
    expect(seasonDaysInWeek(cal, 105)).toBe(7)
    expect(seasonDaysInWeek(cal, 119)).toBe(2)
    expect(seasonDaysInWeek(cal, 140)).toBe(0)
  })

  it('보상은 금화 · 시즌 도장 · (1주 끝 단) 그 시즌 아이템뿐 — 초반 해금 꾸미기와 겹치지 않는다', () => {
    for (const event of SEASON_EVENTS) for (const week of [1, 2, 5]) {
      for (const tier of weekTrack(event, week)) {
        if (tier.reward.kind === 'decor') {
          expect(decor.get(tier.reward.id)?.rule.kind).toBe('event')
          expect(tier.reward.id).toBe(event.item)
          expect(week).toBe(1)
        } else if (tier.reward.kind === 'coins') expect(tier.reward.amount).toBeGreaterThan(0)
      }
    }
    expect(weekTrack(winter, 1)[4].reward).toEqual({ kind: 'decor', id: 'snow-beanie' })
    expect(weekTrack(winter, 2)[4].reward).toEqual({ kind: 'stamp', big: true })
    // 겨울 2단·4단은 예전 별 등불·리본 방석(초반 해금)이 아니라 눈꽃 도장
    expect(rewardLabel(winter, weekTrack(winter, 1)[1].reward, id => decor.get(id)!.name)).toBe('눈꽃 도장')
    expect(rewardLabel(winter, weekTrack(winter, 1)[0].reward, id => decor.get(id)!.name)).toBe('금화 5')
    expect(rewardLabel(winter, weekTrack(winter, 1)[4].reward, id => decor.get(id)!.name)).toBe('눈꽃 털모자')
  })

  it('그 주 놀이 횟수·논 날만큼 단이 열리고, 받은 기록과 예전 계절 아이템 받기를 인정한다', () => {
    const none = trackState(spring, 1, { plays: 0, days: 0 }, [], [], 2027)
    expect(none.every(tier => !tier.reached && !tier.claimed)).toBe(true)
    // 한 날에 많이 놀아도 3단부터는 다른 날에 와야 열린다
    const oneSitting = trackState(spring, 1, { plays: 9, days: 1 }, [trackKey('spring', 2027, 1, 1)], [], 2027)
    expect(oneSitting.map(tier => tier.reached)).toEqual([true, true, false, false, false])
    expect(oneSitting.map(tier => tier.claimed)).toEqual([true, false, false, false, false])
    expect(trackState(spring, 1, { plays: 4, days: 3 }, [], [], 2027).map(tier => tier.reached)).toEqual([true, true, true, true, false])
    expect(trackState(spring, 1, { plays: 4, days: 4 }, [], [], 2027).every(tier => tier.reached)).toBe(true)
    expect(trackState(spring, 1, { plays: 0, days: 0 }, [], ['blossom-crown'], 2027)[4].claimed).toBe(true)
    // 다른 주 · 다른 시즌의 기록은 이 주 단을 채우지 않는다
    expect(trackState(spring, 2, { plays: 5, days: 4 }, [trackKey('spring', 2027, 1, 1)], [], 2027)[0].claimed).toBe(false)
    expect(trackState(spring, 1, { plays: 5, days: 4 }, [trackKey('spring', 2026, 1, 1)], [], 2027)[0].claimed).toBe(false)
  })

  it('다음 단까지 남은 것 — 다 닿으면 null(「0번 더」를 보이지 않는다)', () => {
    expect(nextTierGap(trackState(spring, 2, { plays: 1, days: 1 }, [], [], 2027), { plays: 1, days: 1 })).toEqual({ tier: 2, unit: 'plays', left: 2 })
    expect(nextTierGap(trackState(spring, 2, { plays: 6, days: 2 }, [], [], 2027), { plays: 6, days: 2 })).toEqual({ tier: 4, unit: 'days', left: 1 })
    expect(nextTierGap(trackState(spring, 2, { plays: 6, days: 5 }, [], [], 2027), { plays: 6, days: 5 })).toBeNull()
  })

  it('보관함 정리는 보상 길 기록만 남기고(예전 키는 1주로 옮긴다), 받은 금화를 합산한다', () => {
    const saved = ['blossom-crown', 'track:spring:2027:1', 'track:spring:2027:3', 'track:chuseok:2026:1', trackKey('spring', 2027, 3, 1), 'track:nope:2027:1', 'track:spring:2027:9', 'track:spring:2027:w0:1', 'track:spring:2027:w21:1', 7, 'track:spring:2027:1']
    expect(cleanTrackClaims(saved)).toEqual([trackKey('spring', 2027, 1, 1), trackKey('spring', 2027, 1, 3), trackKey('chuseok', 2026, 1, 1), trackKey('spring', 2027, 3, 1)])
    expect(cleanTrackClaims('x')).toEqual([])
    // 1주 금화는 예전 값(5 · 10 · 보너스 15)과 같다 — 옮겨도 지갑이 바뀌지 않는다
    expect(trackCoins(['track:spring:2027:1', 'track:spring:2027:3', 'track:spring:2027:6'])).toBe(5 + 10 + 15)
    expect(trackCoins([trackKey('spring', 2027, 1, 2), trackKey('spring', 2027, 1, 5)])).toBe(0)
    // 2주부터: 금화 2 · 3 · 보너스 5
    expect(trackCoins([trackKey('spring', 2027, 2, 1), trackKey('spring', 2027, 2, 3), trackKey('spring', 2027, 2, 6)])).toBe(2 + 3 + 5)
  })
})

describe('해 바뀜 — 겨울 시즌은 시작한 해로 묶인다', () => {
  it('12월과 이듬해 1·2월은 같은 시즌(같은 해)이고 주 번호가 이어진다', () => {
    const dec = seasonCalendar(winter, new Date('2026-12-12T09:00:00'))!
    const jan = seasonCalendar(winter, new Date('2027-01-15T09:00:00'))!
    const feb = seasonCalendar(winter, new Date('2027-02-28T20:00:00'))!
    expect([dec.year, jan.year, feb.year]).toEqual([2026, 2026, 2026])
    expect(dec.week).toBe(2)
    expect(jan.week).toBe(7)
    expect(feb.week).toBe(13)
    expect(dec.weeks).toBe(13)
    expect(seasonCalendar(winter, new Date('2027-12-03T09:00:00'))!.year).toBe(2027)
    expect(seasonCalendar(winter, new Date('2027-03-01T09:00:00'))).toBeNull()
  })

  it('12월에 받은 단은 1월에 다시 받을 수 없다 — 예전 달력 연도 키도 옮겨져 막힌다', () => {
    const jan = seasonCalendar(winter, new Date('2027-01-08T09:00:00'))!
    // 새 키: 12월 1주에 받은 기록
    const claims = [trackKey('winter', 2026, 1, 1)]
    expect(trackState(winter, 1, { plays: 9, days: 4 }, claims, [], jan.year)[0].claimed).toBe(true)
    // 예전 키(달력 연도 2026, 12월에 받음) → 2026 시즌 1주로 옮겨져 1월에도 받은 것
    const legacy = cleanTrackClaims(['track:winter:2026:1', 'track:winter:2026:3', 'track:winter:2026:6'])
    const tiers = trackState(winter, 1, { plays: 9, days: 4 }, legacy, [], jan.year)
    expect(tiers[0].claimed && tiers[2].claimed).toBe(true)
    // 예전 방식이라면 1월 키는 track:winter:2027:… 로 달라져 다시 열렸다 — 지금 키는 시즌 해(2026)를 쓴다
    expect(tiers[0].key).toBe('track:winter:2026:w1:1')
    expect(migrateTrackKey('track:winter:2026:1')).toBe('track:winter:2026:w1:1')
    expect(migrateTrackKey('track:winter:2026:w4:2')).toBe('track:winter:2026:w4:2')
    expect(migrateTrackKey('blossom-crown')).toBeNull()
  })
})

describe('도장 교환소 — 모은 시즌 도장을 정해진 가격으로 바꾸고, 시즌 끝 큰 선물은 모은 수로 받는다', () => {
  const holiday = ev('holiday')
  const pumpkin = ev('pumpkin')
  /** 한 시즌을 주마다 같은 단까지 받은 기록 */
  const season = (eventId: 'winter' | 'holiday' | 'pumpkin', year: number, weeks: number, tiers: number[]) =>
    Array.from({ length: weeks }, (_, index) => tiers.map(tier => trackKey(eventId, year, index + 1, tier))).flat()

  it('가격은 고정(뽑기·확률 없음) · 꾸미기 후보는 늦게 열리는 3·4등급뿐 — 초반 해금·이벤트 아이템과 겹치지 않는다', () => {
    expect(SHOP_PRICES.season).toEqual({ title: 8, frame: 16, decor: 24, grand: 30 })
    expect(SHOP_PRICES.festival).toEqual({ title: 2, frame: 4, grand: 6 })
    const eventItems = new Set(SEASON_EVENTS.map(event => event.item))
    for (const id of SHOP_DECOR_POOL) {
      const item = decor.get(id)!
      expect(item.tier).toBeGreaterThanOrEqual(3)
      expect(item.rule.kind).not.toBe('event')
      expect(eventItems.has(id)).toBe(false)
    }
  })

  it('균형: 겨울 13주를 꽉 채우면 전부, 주 3일만 놀면 칭호·액자까지 — 축제는 짧아도 큰 선물에 닿는다', () => {
    const full = seasonStamps(winter, 2026, season('winter', 2026, 13, [2, 4, 5]))
    expect(full).toBe(2 + 12 * 5)
    expect(full).toBeGreaterThanOrEqual(SHOP_PRICES.season.title + SHOP_PRICES.season.frame + SHOP_PRICES.season.decor)
    const threeDays = seasonStamps(winter, 2026, season('winter', 2026, 13, [2, 4]))
    expect(threeDays).toBe(26)
    expect(threeDays).toBeGreaterThanOrEqual(SHOP_PRICES.season.title + SHOP_PRICES.season.frame)
    expect(threeDays).toBeLessThan(SHOP_PRICES.season.grand)
    // 가장 짧은 축제(호박등 2주)도 꽉 채우면 칭호·액자와 큰 선물까지
    const shortest = seasonStamps(pumpkin, 2026, season('pumpkin', 2026, 2, [2, 4, 5]))
    expect(shortest).toBe(7)
    expect(shortest).toBeGreaterThanOrEqual(SHOP_PRICES.festival.title + SHOP_PRICES.festival.frame)
    expect(shortest).toBeGreaterThanOrEqual(SHOP_PRICES.festival.grand)
    expect(seasonStamps(holiday, 2026, season('holiday', 2026, 3, [2, 4, 5]))).toBe(12)
  })

  it('바꾸면 잔액만 줄고 모은 수는 그대로 — 큰 선물은 모은 수로 열린다', () => {
    const before = stampShop(winter, 2026, 30, [], [])
    expect(before.balance).toBe(30)
    expect(before.offers.map(offer => [offer.slot, offer.ready])).toEqual([['title', true], ['frame', true], ['decor', true]])
    expect(before.grand).toMatchObject({ ready: true, decor: 'treasure', owned: false })
    const log = [shopKey('winter', 2026, 'title'), shopKey('winter', 2026, 'frame')]
    const after = stampShop(winter, 2026, 30, log, [])
    expect(after).toMatchObject({ collected: 30, spent: 24, balance: 6, title: '눈꽃 모험가', frame: true })
    expect(after.offers[2]).toMatchObject({ slot: 'decor', ready: false, need: 18 })
    expect(after.grand.ready).toBe(true)
    const done = stampShop(winter, 2026, 30, [...log, shopKey('winter', 2026, 'grand', 'treasure')], [])
    expect(done.grand).toMatchObject({ owned: true, ready: false, decor: 'treasure' })
    expect(done.title).toBe('눈꽃 전설 모험가')
    // 다른 시즌(해)·다른 이벤트의 교환은 섞이지 않는다
    expect(stampShop(winter, 2027, 30, log, []).spent).toBe(0)
    expect(stampShop(ev('spring'), 2026, 30, log, []).spent).toBe(0)
  })

  it('꾸미기는 아직 안 가진 후보를 정해진 순서로 — 바꾼 것은 그 아이템으로 남고, 다 가졌으면 바꿀 수 없다', () => {
    expect(stampShop(winter, 2026, 40, [], []).offers[2].decor).toBe('moon-bell')
    expect(stampShop(winter, 2026, 40, [], ['moon-bell']).offers[2].decor).toBe('wizard-hat')
    const bought = stampShop(winter, 2026, 40, [shopKey('winter', 2026, 'decor', 'moon-bell')], ['moon-bell'])
    expect(bought.offers[2]).toMatchObject({ decor: 'moon-bell', owned: true })
    // 큰 선물은 교환소에서 받은 꾸미기를 다시 주지 않는다
    expect(stampShop(winter, 2026, 40, [shopKey('winter', 2026, 'decor', 'treasure')], ['treasure']).grand.decor).toBe('crown')
    const all = stampShop(winter, 2026, 40, [], ['moon-bell', 'wizard-hat', 'crown', 'treasure'])
    expect(all.offers[2]).toMatchObject({ decor: null, ready: false })
    expect(all.grand).toMatchObject({ decor: null, ready: true })
    // 축제는 꾸미기 칸 없이 큰 선물이 꾸미기
    const fest = stampShop(holiday, 2026, 6, [], [])
    expect(fest.offers.map(offer => offer.slot)).toEqual(['title', 'frame'])
    expect(fest.grand).toMatchObject({ price: 6, ready: true, decor: 'moon-bell' })
  })

  it('교환 기록 정리: 바른 키만, 한 시즌 한 칸에 하나', () => {
    const saved = [shopKey('winter', 2026, 'title'), shopKey('winter', 2026, 'title'), 'shop:winter:2026:decor:star-lamp', 'shop:nope:2026:title', 'shop:winter:2026:hat', shopKey('winter', 2026, 'decor', 'moon-bell'), shopKey('winter', 2026, 'decor', 'crown'), 3]
    expect(cleanShopLog(saved)).toEqual([shopKey('winter', 2026, 'title'), shopKey('winter', 2026, 'decor', 'moon-bell')])
    expect(cleanShopLog('x')).toEqual([])
  })
})
