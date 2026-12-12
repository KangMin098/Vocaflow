// apps/web/src/lib/play-content/__tests__/pet-care.test.ts
import { describe, expect, it } from 'vitest'
import { careSpent, cleanCare, moodToday } from '../pet-care'
import { coinBalance } from '../coins'
import type { PlayGrowth } from '../growth'

const g = (plays: number): PlayGrowth => {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(plays), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0 }
}

describe('동료 돌보기 — 금화로 주고, 기분은 오르기만(벌 없음)', () => {
  it('오늘 돌봄 수만큼 기분이 오르고, 간식+장난감이면 +1, 최대 4', () => {
    expect(moodToday([], 10)).toBe(0)
    expect(moodToday([{ item: 'cookie', day: 10 }], 10)).toBe(1)
    expect(moodToday([{ item: 'cookie', day: 10 }, { item: 'ball', day: 10 }], 10)).toBe(3)
    expect(moodToday(Array.from({ length: 9 }, () => ({ item: 'cookie' as const, day: 10 })), 10)).toBe(4)
  })

  it('다음 날은 보통으로 돌아갈 뿐 음수가 되지 않는다', () => {
    expect(moodToday([{ item: 'cake', day: 9 }], 10)).toBe(0)
  })

  it('쓴 금화는 잔액에서 빠진다', () => {
    const records = [{ item: 'cookie' as const, day: 1 }, { item: 'wand' as const, day: 1 }]
    expect(careSpent(records)).toBe(30)
    expect(coinBalance(g(100), [], careSpent(records))).toBe(70)
  })

  it('저장값 정리', () => {
    expect(cleanCare([{ item: 'cookie', day: 1 }, { item: 'nope', day: 1 }, { item: 'ball', day: 1.5 }, 'x'])).toEqual([{ item: 'cookie', day: 1 }])
  })
})
