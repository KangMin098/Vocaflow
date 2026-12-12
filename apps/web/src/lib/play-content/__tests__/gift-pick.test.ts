// apps/web/src/lib/play-content/__tests__/gift-pick.test.ts
import { describe, expect, it } from 'vitest'
import { cleanGranted, giftPick, GIFT_STAMP_DAYS } from '../gift-pick'
import { cleanEquipped, decorationStates } from '../decorations'
import type { PlayGrowth } from '../growth'

function growth(playDays: number, known = 0): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(0), speak: s(0), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}

describe('도장 선물 고르기 — 누적 논 날 도장마다 정해진 두 후보 중 하나', () => {
  it('첫 모험(1일)은 선물이 없고, 3일 도장부터 선물이 생긴다', () => {
    expect(GIFT_STAMP_DAYS[0]).toBe(3)
    expect(giftPick(growth(2), [])).toMatchObject({ earned: 0, pending: 0, offer: [] })
    const pick = giftPick(growth(3), [])
    expect(pick).toMatchObject({ earned: 1, pending: 1 })
    expect(pick.offer).toHaveLength(2)
  })

  it('후보는 같은 기록이면 항상 같다(뽑기 없음)', () => {
    expect(giftPick(growth(7, 5), []).offer).toEqual(giftPick(growth(7, 5), []).offer)
  })

  it('고르면 바로 열리고 장착할 수 있으며, 다음 후보에서 빠진다', () => {
    const first = giftPick(growth(3), [])
    const chosen = first.offer[0]
    expect(decorationStates(growth(3), [chosen]).find(state => state.decoration.id === chosen)).toMatchObject({ unlocked: true, left: 0 })
    expect(cleanEquipped([chosen], growth(3), [chosen])).toEqual([chosen])
    expect(giftPick(growth(3), [chosen])).toMatchObject({ pending: 0, offer: [] })
    expect(giftPick(growth(7), [chosen]).offer).not.toContain(chosen)
  })

  it('저장값은 있는 id 만 중복 없이', () => {
    expect(cleanGranted(['crown', 'crown', 'nope', 3])).toEqual(['crown'])
    expect(cleanGranted('x')).toEqual([])
  })
})
