// apps/web/src/lib/play-content/__tests__/event-missions.test.ts
import { describe, expect, it } from 'vitest'
import { BONUS_TIER, bonusTier, cleanTrackClaims, eventDaysLeft, eventMissions, missionsFor, SEASON_EVENTS, trackCoins, trackKey } from '../seasons'
import type { PlayGrowth } from '../growth'

const ev = (id: string) => SEASON_EVENTS.find(event => event.id === id)!
function growth(speak: number, read: number, days: number): PlayGrowth {
  const s = (w: number) => ({ total: w, today: 0, week: w })
  return { skills: { listen: s(0), speak: s(speak), read: s(read), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: days }
}

describe('이벤트 미션 — 실제 기록으로만 채운다', () => {
  it('세 미션의 진행과 완료', () => {
    const missions = eventMissions(ev('spring'), growth(2, 3, 5))
    expect(missions.map(m => [m.id, m.done, m.goal, m.complete])).toEqual([['speak', 2, 4, false], ['read', 3, 3, true], ['days', 2, 2, true]])
    expect(eventMissions(ev('holiday'), growth(0, 0, 0))[0].label).toBe('이번 주 말하기 5번')
    expect(missionsFor(ev('spring'), { speak: 4, read: 3, days: 2 }).every(m => m.complete)).toBe(true)
  })
  it('셋을 다 하면 그 주 보너스 단이 열리고, 받은 것은 영구', () => {
    const none = bonusTier(ev('spring'), 1, false, [], 2027)
    expect(none.reached).toBe(false)
    const key = trackKey('spring', 2027, 1, BONUS_TIER)
    const all = bonusTier(ev('spring'), 1, true, [key], 2027)
    expect(all).toMatchObject({ reached: true, claimed: true, key, reward: { kind: 'coins', amount: 15 } })
    expect(bonusTier(ev('spring'), 3, true, [key], 2027)).toMatchObject({ claimed: false, reward: { kind: 'coins', amount: 5 } })
    expect(cleanTrackClaims([key])).toEqual([key])
    expect(trackCoins([key, trackKey('spring', 2027, 1, 1)])).toBe(15 + 5)
  })
  it('남은 날(오늘 포함)', () => {
    expect(eventDaysLeft(ev('holiday'), new Date('2026-12-20T09:00:00'))).toBe(12)
    expect(eventDaysLeft(ev('holiday'), new Date('2026-12-31T23:00:00'))).toBe(1)
    expect(eventDaysLeft(ev('holiday'), new Date('2026-12-12T09:00:00'))).toBe(0)
    expect(eventDaysLeft(ev('pumpkin'), new Date('2026-10-30T09:00:00'))).toBe(2)
  })
})
