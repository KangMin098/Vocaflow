// apps/web/src/lib/play-content/__tests__/season-week.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  calendarDay, cleanWeekLog, mondayOf, nextWeekLog, practiceChoices, SEASON_EVENTS, SEASON_WORD_POOL, SEASON_WORDS_PER_WEEK, seasonView, seasonWordRecord, seasonWordsForWeek, trackKey, weekRecord, type WeekLog,
} from '../seasons'
import type { GrowthWeek, PlayGrowth } from '../growth'
import { PLAY_WORDS } from '../words'

const winter = SEASON_EVENTS.find(event => event.id === 'winter')!
const s = (week: number) => ({ total: week, today: 0, week })
function growth(now: { listen: number; speak: number; read: number; days: number }, weeks: GrowthWeek[] = []): PlayGrowth {
  return { skills: { listen: s(now.listen), speak: s(now.speak), read: s(now.read), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: now.days, weeks }
}
const week = (start: number, listen: number, speak = 0, read = 0): GrowthWeek => ({ start, skills: { listen, speak, read, write: 0 }, listening: null })

const NOW = new Date('2027-01-13T10:00:00') // 겨울 시즌 7주째(수요일)
const THIS = mondayOf(calendarDay(NOW))

describe('주간 단계 — 주마다 새 단 묶음, 지난 주 미수령은 남는다', () => {
  it('이번 주까지 열리고 다음 주는 미리보기 하나, 단은 그 주 놀이 횟수·논 날로 열린다', () => {
    const view = seasonView(winter, growth({ listen: 3, speak: 0, read: 0, days: 2 }), [], [], {}, NOW)!
    expect(view.calendar.week).toBe(7)
    expect(view.weeks).toHaveLength(8)
    expect(view.weeks[6]).toMatchObject({ current: true, open: true, plays: 3, days: 2, seasonDays: 7 })
    expect(view.weeks[6].tiers.map(tier => tier.reached)).toEqual([true, true, true, false, false])
    // 하루에 몰아서 놀면 3단부터는 열리지 않는다
    expect(seasonView(winter, growth({ listen: 9, speak: 0, read: 0, days: 1 }), [], [], {}, NOW)!.weeks[6].tiers.map(tier => tier.reached)).toEqual([true, true, false, false, false])
    expect(view.weeks[7]).toMatchObject({ open: false, plays: null, waiting: 0 })
    expect(view.weeks[7].tiers.every(tier => !tier.reached)).toBe(true)
  })

  it('지난 주(growth.weeks)에 닿고 안 받은 단은 지금 받을 수 있고, 받은 단은 받음으로 남는다', () => {
    const lastWeek = THIS - 7
    const claims = [trackKey('winter', 2026, 6, 1)]
    const view = seasonView(winter, growth({ listen: 0, speak: 0, read: 0, days: 0 }, [week(lastWeek, 5)]), claims, [], {}, NOW)!
    const w6 = view.weeks[5]
    // growth.weeks 는 논 날 수가 없다 — 놀았으면 적어도 하루만 인정한다(꾸미지 않는다)
    expect(w6).toMatchObject({ week: 6, open: true, current: false, plays: 5, days: 1 })
    expect(w6.tiers.map(tier => [tier.reached, tier.claimed])).toEqual([[true, true], [true, false], [false, false], [false, false], [false, false]])
    expect(w6.waiting).toBe(1)
    // 그 주를 이 기기가 봤으면(논 날 4일 기록) 날 단까지 열린다
    const seen: WeekLog = { [String(lastWeek)]: { plays: 5, speak: 0, read: 0, days: 4 } }
    const withLog = seasonView(winter, growth({ listen: 0, speak: 0, read: 0, days: 0 }, [week(lastWeek, 5)]), claims, [], seen, NOW)!.weeks[5]
    expect(withLog.tiers.map(tier => tier.reached)).toEqual([true, true, true, true, true])
    expect(withLog.waiting).toBe(4)
    // 기록이 없는 지난 주는 모른다(null) — 0으로 꾸미지 않고 열린 단도 없다
    expect(view.weeks[0]).toMatchObject({ plays: null, waiting: 0 })
  })

  it('growth.weeks 밖(4주보다 오래된) 주는 기기 기록으로 지킨다 · 미션 셋을 채운 주는 보너스가 남는다', () => {
    const old = String(THIS - 7 * 5) // 2주째
    const log: WeekLog = { [old]: { plays: 6, speak: 4, read: 3, days: 4 } }
    const view = seasonView(winter, growth({ listen: 0, speak: 0, read: 0, days: 0 }), [], [], log, NOW)!
    const w2 = view.weeks[1]
    expect(w2).toMatchObject({ week: 2, plays: 6 })
    expect(w2.tiers.every(tier => tier.reached)).toBe(true)
    expect(w2.bonus).toMatchObject({ reached: true, claimed: false, key: trackKey('winter', 2026, 2, 6) })
    expect(w2.waiting).toBe(6)
  })

  it('받은 도장 수를 시즌별로 센다(큰 도장은 3개)', () => {
    const claims = [trackKey('winter', 2026, 1, 2), trackKey('winter', 2026, 3, 4), trackKey('winter', 2026, 3, 5), trackKey('winter', 2026, 3, 1), trackKey('winter', 2025, 1, 2)]
    expect(seasonView(winter, growth({ listen: 0, speak: 0, read: 0, days: 0 }), claims, [], {}, NOW)!.stamps).toBe(1 + 1 + 3)
  })
})

describe('주별 기기 기록', () => {
  it('본 값 중 큰 값만 남기고, 바뀐 것이 없으면 같은 객체(쓰기 생략)', () => {
    const g = growth({ listen: 2, speak: 4, read: 3, days: 2 }, [week(THIS - 7, 9, 1, 1), week(THIS, 2, 4, 3)])
    const first = nextWeekLog({}, g, NOW)
    expect(first[String(THIS)]).toEqual({ plays: 9, speak: 4, read: 3, days: 2 })
    expect(first[String(THIS - 7)]).toEqual({ plays: 11, speak: 1, read: 1, days: 0 })
    expect(nextWeekLog(first, g, NOW)).toBe(first)
    // 값이 줄어든 growth 가 와도 기록은 줄지 않는다
    const lower = nextWeekLog(first, growth({ listen: 0, speak: 0, read: 0, days: 0 }), NOW)
    expect(lower).toBe(first)
    expect(weekRecord(growth({ listen: 0, speak: 0, read: 0, days: 0 }), first, THIS - 7, NOW)).toEqual({ plays: 11, speak: 1, read: 1, days: 0 })
    expect(weekRecord(g, first, THIS + 7, NOW)).toBeNull()
  })
  it('깨진 저장값은 버린다', () => {
    expect(cleanWeekLog({ 20000: { plays: 3, speak: 1, read: 0, days: 9 }, x: { plays: 1 }, 20007: { plays: -1 }, 20014: 'no' })).toEqual({ 20000: { plays: 3, speak: 1, read: 0, days: 7 } })
    expect(cleanWeekLog([1, 2])).toEqual({})
  })
})

describe('시즌 영어 미션 낱말', () => {
  it('시즌 낱말 묶음은 3개씩 겹치지 않고, 모두 검토된 소리·그림이 있다', () => {
    const publicDir = join(__dirname, '../../../../public')
    for (const event of SEASON_EVENTS) {
      const words = SEASON_WORD_POOL[event.id]
      expect(words.length % SEASON_WORDS_PER_WEEK).toBe(0)
      expect(words.length).toBeGreaterThanOrEqual(6)
      expect(new Set(words).size).toBe(words.length)
      for (const word of words) {
        const entry = PLAY_WORDS[word]
        expect(entry, word).toBeTruthy()
        expect(entry.picture, word).toBeTruthy()
        expect(existsSync(join(publicDir, entry.audio)), entry.audio).toBe(true)
        expect(existsSync(join(publicDir, entry.picture!.src)), entry.picture!.src).toBe(true)
      }
    }
  })
  it('주마다 정해진 순서로 바뀐다 — 1주는 예전 낱말 그대로, 같은 주는 늘 같은 낱말, 묶음을 다 쓰면 처음부터', () => {
    expect(seasonWordsForWeek('winter', 1)).toEqual(['star', 'cold', 'hat'])
    expect(seasonWordsForWeek('winter', 2)).toEqual(['tree', 'milk', 'bed'])
    expect(seasonWordsForWeek('winter', 7)).toEqual(['moon', 'shoe', 'sleep'])
    expect(seasonWordsForWeek('winter', 5)).toEqual(seasonWordsForWeek('winter', 1))
    expect(seasonWordsForWeek('holiday', 3)).toEqual(['star', 'tree', 'box'])
    for (const event of SEASON_EVENTS) for (const week of [1, 2, 3, 9]) {
      expect(seasonWordsForWeek(event.id, week)).toHaveLength(3)
      expect(seasonWordsForWeek(event.id, week)).toEqual(seasonWordsForWeek(event.id, week))
    }
    expect(seasonWordsForWeek('chuseok', 1)).not.toEqual(seasonWordsForWeek('chuseok', 2))
  })

  it('기억 상태는 실제 낱말 기록이 있을 때만 — 없으면 null(꾸미지 않는다)', () => {
    expect(seasonWordRecord(['moon', 'shoe', 'sleep'], undefined)).toBeNull()
    expect(seasonWordRecord(['moon', 'shoe', 'sleep'], [])).toEqual([{ word: 'moon', known: false }, { word: 'shoe', known: false }, { word: 'sleep', known: false }])
    expect(seasonWordRecord(['moon', 'shoe', 'sleep'], ['Moon ', 'apple', 'sleep'])!.map(entry => entry.known)).toEqual([true, false, true])
  })

  it('그림 순서는 문제마다 정답 자리가 바뀌고, 같은 순서를 재현한다', () => {
    const words = ['a', 'b', 'c']
    const spots = [0, 1, 2].map(step => practiceChoices(words, step).indexOf(words[step]))
    expect(new Set(spots).size).toBe(3)
    expect(practiceChoices(words, 1)).toEqual(practiceChoices(words, 1))
    for (const step of [0, 1, 2]) expect([...practiceChoices(words, step)].sort()).toEqual(words)
  })
})
