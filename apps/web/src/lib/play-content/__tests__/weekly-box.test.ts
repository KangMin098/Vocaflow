// apps/web/src/lib/play-content/__tests__/weekly-box.test.ts
import { describe, expect, it } from 'vitest'
import type { PlayGrowth } from '../growth'
import { CHEER_CARDS, cleanOpened, weeklyBox } from '../weekly-box'

const growth = (days: number, start = 100): PlayGrowth => ({
  skills: { listen: { total: 1, today: 0, week: 1 }, speak: { total: 0, today: 0, week: 0 }, read: { total: 0, today: 0, week: 0 }, write: { total: 0, today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: days,
  weeks: [{ start, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening: null }],
})

describe('주간 응원 상자 — 3일 놀면 주 1회, 정해진 순서', () => {
  it('3일 전에는 잠겨 있고 남은 날을 알려 준다', () => {
    expect(weeklyBox(growth(2), [])).toMatchObject({ ready: false, daysLeft: 1 })
  })
  it('열 수 있을 때 다음 카드는 앨범 순서대로(뽑기 아님)', () => {
    expect(weeklyBox(growth(3), [])).toMatchObject({ ready: true, card: CHEER_CARDS[0] })
    expect(weeklyBox(growth(5), [80, 90]).card).toEqual(CHEER_CARDS[2])
  })
  it('이번 주에 이미 열었으면 다시 열리지 않고 받은 카드를 보여 준다', () => {
    expect(weeklyBox(growth(6), [90, 100])).toMatchObject({ ready: false, openedThisWeek: true, card: CHEER_CARDS[1], collected: 2 })
  })
  it('첫 앨범 9장을 다 모으면 처음으로 돌지 않고 두 번째 앨범으로 이어진다', () => {
    const nine = [10, 20, 30, 40, 50, 60, 70, 80, 90]
    expect(weeklyBox(growth(3), nine).card).toMatchObject({ season: 2, companion: 'mina' })
    expect(weeklyBox(growth(3), [...nine.slice(0, 8), 100])).toMatchObject({ albumDone: true })
  })
  it('저장값의 숫자 아닌 값·중복을 버린다', () => {
    expect(cleanOpened([100, '100', 100, 1.5, 90])).toEqual([100, 90])
    expect(cleanOpened('x')).toEqual([])
  })
})
