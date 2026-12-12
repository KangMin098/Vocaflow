// apps/web/src/lib/play-content/__tests__/event-track.test.ts
import { describe, expect, it } from 'vitest'
import { cleanTrackClaims, migrateTrackKey, rewardLabel, SEASON_EVENTS, seasonCalendar, trackCoins, trackKey, trackState, trackThresholds, weekTrack } from '../seasons'
import { DECORATIONS } from '../decorations'

const decor = new Map(DECORATIONS.map(item => [item.id, item]))
const ev = (id: string) => SEASON_EVENTS.find(event => event.id === id)!
const spring = ev('spring')
const winter = ev('winter')

describe('주간 보상 길 — 주마다 5단, 실제 놀이 횟수로 열리고 받은 것은 남는다', () => {
  it('문턱은 1번에서 시작해 목표에서 끝나며 단마다 커진다', () => {
    expect(trackThresholds(5)).toEqual([1, 2, 3, 4, 5])
    expect(trackThresholds(6)).toEqual([1, 3, 4, 5, 6])
    for (const event of SEASON_EVENTS) for (const week of [1, 2, 9]) {
      const at = weekTrack(event, week).map(tier => tier.at)
      expect(at).toHaveLength(5)
      expect(at[4]).toBe(event.goal)
      for (let i = 1; i < 5; i++) expect(at[i]).toBeGreaterThan(at[i - 1])
    }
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

  it('그 주 놀이 횟수만큼 단이 열리고, 받은 기록과 예전 계절 아이템 받기를 인정한다', () => {
    const none = trackState(spring, 1, 0, [], [], 2027)
    expect(none.every(tier => !tier.reached && !tier.claimed)).toBe(true)
    const three = trackState(spring, 1, 3, [trackKey('spring', 2027, 1, 1)], [], 2027)
    expect(three.map(tier => tier.reached)).toEqual([true, true, true, false, false])
    expect(three.map(tier => tier.claimed)).toEqual([true, false, false, false, false])
    expect(trackState(spring, 1, 0, [], ['blossom-crown'], 2027)[4].claimed).toBe(true)
    // 다른 주 · 다른 시즌의 기록은 이 주 단을 채우지 않는다
    expect(trackState(spring, 2, 5, [trackKey('spring', 2027, 1, 1)], [], 2027)[0].claimed).toBe(false)
    expect(trackState(spring, 1, 5, [trackKey('spring', 2026, 1, 1)], [], 2027)[0].claimed).toBe(false)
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
    expect(trackState(winter, 1, 9, claims, [], jan.year)[0].claimed).toBe(true)
    // 예전 키(달력 연도 2026, 12월에 받음) → 2026 시즌 1주로 옮겨져 1월에도 받은 것
    const legacy = cleanTrackClaims(['track:winter:2026:1', 'track:winter:2026:3', 'track:winter:2026:6'])
    const tiers = trackState(winter, 1, 9, legacy, [], jan.year)
    expect(tiers[0].claimed && tiers[2].claimed).toBe(true)
    // 예전 방식이라면 1월 키는 track:winter:2027:… 로 달라져 다시 열렸다 — 지금 키는 시즌 해(2026)를 쓴다
    expect(tiers[0].key).toBe('track:winter:2026:w1:1')
    expect(migrateTrackKey('track:winter:2026:1')).toBe('track:winter:2026:w1:1')
    expect(migrateTrackKey('track:winter:2026:w4:2')).toBe('track:winter:2026:w4:2')
    expect(migrateTrackKey('blossom-crown')).toBeNull()
  })
})
