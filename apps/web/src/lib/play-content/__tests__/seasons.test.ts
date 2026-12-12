// apps/web/src/lib/play-content/__tests__/seasons.test.ts
import { describe, expect, it } from 'vitest'
import { activeEvents, SEASON_EVENTS } from '../seasons'
import { DECORATIONS, decorationStates } from '../decorations'
import { giftPick } from '../gift-pick'
import type { PlayGrowth } from '../growth'

function growth(week = 0, playDays = 0): PlayGrowth {
  const s = (w: number) => ({ total: w, today: 0, week: w })
  return { skills: { listen: s(week), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays }
}
const ids = (date: string, claimed: string[] = [], week = 0) => activeEvents(growth(week), claimed as never, new Date(`${date}T12:00:00`)).map(state => state.event.id)

describe('계절·명절 이벤트 — 달력 기간에만 열리고, 실제 놀이로만 받는다', () => {
  it('계절은 늘 하나, 명절·축제는 기간에만 앞에 선다', () => {
    expect(ids('2027-04-10')).toEqual(['spring'])
    expect(ids('2027-07-01')).toEqual(['summer'])
    expect(ids('2026-09-25')).toEqual(['chuseok', 'autumn'])
    expect(ids('2026-10-25')).toEqual(['pumpkin', 'autumn'])
    expect(ids('2026-12-20')).toEqual(['holiday', 'winter'])
    expect(ids('2027-02-07')).toEqual(['seollal', 'winter'])
    expect(ids('2027-02-20')).toEqual(['winter'])
  })

  it('이번 주 놀이 횟수가 목표에 닿아야 받을 수 있고, 받은 것은 표시된다', () => {
    const now = new Date('2027-04-10T12:00:00')
    expect(activeEvents(growth(4), [], now)[0]).toMatchObject({ done: 4, complete: false, claimed: false })
    expect(activeEvents(growth(9), [], now)[0]).toMatchObject({ done: 5, complete: true })
    expect(activeEvents(growth(9), ['blossom-crown'], now)[0]).toMatchObject({ claimed: true })
  })

  it('이벤트 아이템은 기록 문턱으로 열리지 않고 도장 선물 후보에도 나오지 않는다', () => {
    const items = new Set(SEASON_EVENTS.map(event => event.item))
    expect(items.size).toBe(8)
    for (const id of items) expect(DECORATIONS.some(item => item.id === id && item.rule.kind === 'event')).toBe(true)
    expect(decorationStates(growth(999, 999)).filter(state => items.has(state.decoration.id)).every(state => !state.unlocked)).toBe(true)
    expect(giftPick(growth(0, 100), []).offer.some(id => items.has(id))).toBe(false)
    expect(decorationStates(growth(), ['straw-hat']).find(state => state.decoration.id === 'straw-hat')?.unlocked).toBe(true)
  })
})

describe('보상 길 단계 표시', () => {
  it('받음 · 받기(닿은 단만) · 다음 목표 하나 · 잠김', async () => {
    const { tierPhases } = await import('../seasons')
    expect(tierPhases([
      { reached: true, claimed: true },
      { reached: true, claimed: false },
      { reached: false, claimed: false },
      { reached: false, claimed: false },
    ])).toEqual(['claimed', 'ready', 'next', 'locked'])
    expect(tierPhases([{ reached: false, claimed: true }, { reached: false, claimed: false }])).toEqual(['claimed', 'next'])
  })
})
