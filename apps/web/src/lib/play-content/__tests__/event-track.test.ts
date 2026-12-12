// apps/web/src/lib/play-content/__tests__/event-track.test.ts
import { describe, expect, it } from 'vitest'
import { cleanTrackClaims, eventTrack, SEASON_EVENTS, trackCoins, trackKey, trackState, trackThresholds } from '../seasons'
import { DECORATIONS } from '../decorations'

const decorIds = new Set<string>(DECORATIONS.map(item => item.id))
const spring = SEASON_EVENTS.find(event => event.id === 'spring')!
const chuseok = SEASON_EVENTS.find(event => event.id === 'chuseok')!

describe('이벤트 보상 길 — 5단, 실제 놀이 횟수로 열리고 받은 것은 남는다', () => {
  it('문턱은 1번에서 시작해 목표에서 끝나며 단마다 커진다', () => {
    expect(trackThresholds(5)).toEqual([1, 2, 3, 4, 5])
    expect(trackThresholds(6)).toEqual([1, 3, 4, 5, 6])
    for (const event of SEASON_EVENTS) {
      const at = eventTrack(event).map(tier => tier.at)
      expect(at).toHaveLength(5)
      expect(at[4]).toBe(event.goal)
      for (let i = 1; i < 5; i++) expect(at[i]).toBeGreaterThan(at[i - 1])
    }
  })

  it('보상은 기존 꾸미기 id 또는 금화이고, 5단은 그 계절 아이템이다', () => {
    for (const event of SEASON_EVENTS) {
      const tiers = eventTrack(event)
      for (const tier of tiers) {
        if (tier.reward.kind === 'decor') expect(decorIds.has(tier.reward.id)).toBe(true)
        else expect(tier.reward.amount).toBeGreaterThan(0)
      }
      expect(tiers[4].reward).toEqual({ kind: 'decor', id: event.item })
    }
  })

  it('놀이 횟수만큼 단이 열리고, 받은 기록과 예전 계절 아이템 받기를 인정한다', () => {
    const none = trackState(spring, 0, [], [], 2027)
    expect(none.every(tier => !tier.reached && !tier.claimed)).toBe(true)
    const three = trackState(spring, 3, [trackKey('spring', 2027, 1)], [], 2027)
    expect(three.map(tier => tier.reached)).toEqual([true, true, true, false, false])
    expect(three.map(tier => tier.claimed)).toEqual([true, false, false, false, false])
    // 예전 방식으로 계절 아이템을 이미 받았으면 5단은 받은 것
    expect(trackState(spring, 0, [], ['blossom-crown'], 2027)[4].claimed).toBe(true)
    // 다른 해의 기록은 올해 단을 채우지 않는다(다음 해 다시 열림)
    expect(trackState(spring, 5, [trackKey('spring', 2026, 1)], [], 2027)[0].claimed).toBe(false)
  })

  it('보관함 정리는 보상 길 기록만 남기고, 받은 금화를 합산한다', () => {
    const saved = ['blossom-crown', trackKey('spring', 2027, 1), trackKey('spring', 2027, 3), trackKey('chuseok', 2026, 1), 'track:nope:2027:1', 'track:spring:2027:9', 7, trackKey('spring', 2027, 1)]
    expect(cleanTrackClaims(saved)).toEqual([trackKey('spring', 2027, 1), trackKey('spring', 2027, 3), trackKey('chuseok', 2026, 1)])
    expect(cleanTrackClaims('x')).toEqual([])
    expect(trackCoins(saved as string[])).toBe(5 + 10 + 5)
    expect(trackCoins([trackKey('spring', 2027, 2)])).toBe(0)
    expect(eventTrack(chuseok)[0].reward).toEqual({ kind: 'coins', amount: 5 })
  })
})
