// apps/web/src/lib/play-content/__tests__/season-stage.test.ts
// 시즌 공연 등급: 시즌 시작 스냅샷 대비 새로 기억한 낱말 수로만 열리는 상위 등급 · 개인 문턱 · 스냅샷 저장 · 도장 · 접기
import { describe, expect, it } from 'vitest'
import {
  calendarDay, cleanSeasonStarts, cleanStageLog, cleanWeekLog, foldStageLog, learnedCount, mondayOf, nextSeasonStarts, SEASON_EVENTS, seasonCalendar, seasonStage, seasonStartKey,
  seasonView, STAGE_BASE, STAGE_CAP, stageKey, stageNeeds, stageStamps, stageSumKey, type SeasonStarts,
} from '../seasons'
import type { GrowthWeek, PlayGrowth } from '../growth'

const ev = (id: string) => SEASON_EVENTS.find(event => event.id === id)!
const winter = ev('winter')
const holiday = ev('holiday')
const s = (total: number, week = 0) => ({ total, today: 0, week })
function growth(extra: Partial<PlayGrowth> = {}, total = 0, weeks: GrowthWeek[] = []): PlayGrowth {
  return { skills: { listen: s(total), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, weeks, ...extra }
}
const words = (count: number) => Array.from({ length: count }, (_, index) => `w${String.fromCharCode(97 + (index % 26))}${String.fromCharCode(97 + Math.floor(index / 26))}`)
const NOW = new Date('2027-01-13T10:00:00') // 겨울 7주째
const winterCal = seasonCalendar(winter, NOW)!
const WINTER_KEY = seasonStartKey('winter', 2026)

describe('공연 등급 문턱 — tierNeeds 와 같은 방식(기본값 아래로 내려가지 않고 개인 속도로 오르되 상한)', () => {
  it('기본값: 남은 주가 길면 3·6·10, 3주 이하면 1·3·5', () => {
    expect(stageNeeds(13)).toEqual([...STAGE_BASE.long])
    expect(stageNeeds(3)).toEqual([...STAGE_BASE.short])
    expect(stageNeeds(1)).toEqual([...STAGE_BASE.short])
  })

  it('개인 속도(놀이 한 번당 기억 낱말 × 평균 주 놀이 × 남은 주)의 30·60·100% 로 오르고 상한을 넘지 않는다', () => {
    // 0.15 × 10 × 10 = 15 → 4.5 · 9 · 15
    expect(stageNeeds(10, { learned: 15, plays: 100, avg: 10 })).toEqual([5, 9, 15])
    // 빠른 아이도 상한에서 멈춘다
    expect(stageNeeds(13, { learned: 200, plays: 200, avg: 40 })).toEqual([...STAGE_CAP.long])
    // 누적 놀이가 적거나 평균을 모르면 기본값
    expect(stageNeeds(10, { learned: 15, plays: 10, avg: 10 })).toEqual([...STAGE_BASE.long])
    expect(stageNeeds(10, { learned: 15, plays: 100, avg: 0 })).toEqual([...STAGE_BASE.long])
    // 느린 속도는 기본값을 지킨다
    expect(stageNeeds(10, { learned: 1, plays: 100, avg: 5 })).toEqual([...STAGE_BASE.long])
    for (const weeksLeft of [1, 2, 3, 4, 8, 13]) for (const learned of [0, 5, 40, 300]) {
      const at = stageNeeds(weeksLeft, { learned, plays: 100, avg: 20 })
      at.forEach((value, index) => { if (index > 0) expect(value).toBeGreaterThan(at[index - 1]) })
    }
  })
})

describe('시즌 시작 스냅샷 — 주 기록 저장소에 아이별로, 한 번 정하면 바꾸지 않는다', () => {
  it('learnedWords 가 있을 때만 열린 시즌마다 만든다(누적 낱말 · 누적 놀이 · 주 · 앞 4주 평균)', () => {
    expect(nextSeasonStarts({}, growth(), {}, NOW)).toEqual({})
    const start = nextSeasonStarts({}, growth({ learnedWords: ['Moon', 'moon', 'star'] }, 30), {}, NOW)
    expect(start).toEqual({ [WINTER_KEY]: { learned: 2, plays: 30, week: winterCal.week, avg: 0, words: ['moon', 'star'] } })
    // 다시 봐도(낱말이 늘어도) 바꾸지 않는다 — 같은 객체
    expect(nextSeasonStarts(start, growth({ learnedWords: words(9) }, 80), {}, NOW)).toBe(start)
  })

  it('앞 4주 평균 놀이 횟수를 함께 남긴다', () => {
    const THIS = mondayOf(calendarDay(NOW))
    const weeks: GrowthWeek[] = [1, 2].map(back => ({ start: THIS - 7 * back, skills: { listen: 6, speak: 2, read: 0, write: 0 }, listening: null }))
    expect(nextSeasonStarts({}, growth({ learnedWords: ['a'] }, 40, weeks), {}, NOW)[WINTER_KEY].avg).toBe(8)
  })

  it('열린 시즌이 아닌 스냅샷은 지운다', () => {
    const old: SeasonStarts = { [seasonStartKey('autumn', 2026)]: { learned: 3, plays: 9, week: 2, avg: 0 }, [WINTER_KEY]: { learned: 1, plays: 2, week: 1, avg: 0 } }
    expect(nextSeasonStarts(old, growth(), {}, NOW)).toEqual({ [WINTER_KEY]: { learned: 1, plays: 2, week: 1, avg: 0 } })
  })

  it('주 기록과 한 저장값에 함께 있어도 서로의 정리에 섞이지 않는다', () => {
    const saved = { 20000: { plays: 3, speak: 1, read: 0, days: 2 }, [WINTER_KEY]: { learned: 4, plays: 10, week: 2, avg: 1.234 }, 'start:nope:2026': { learned: 1 }, 'start:winter:2025': { learned: -1, plays: 0, week: 1 } }
    expect(cleanWeekLog(saved)).toEqual({ 20000: { plays: 3, speak: 1, read: 0, days: 2 } })
    expect(cleanSeasonStarts(saved)).toEqual({ [WINTER_KEY]: { learned: 4, plays: 10, week: 2, avg: 1.23 } })
    expect(cleanSeasonStarts([1])).toEqual({})
  })

  it('learnedCount: 소문자 중복 제거 · 기록이 없으면 null', () => {
    expect(learnedCount({ learnedWords: ['A', 'a', ' b '] })).toBe(2)
    expect(learnedCount({})).toBeNull()
  })
})

describe('공연 등급 상태 — 새로 기억한 낱말로만 열린다', () => {
  const starts: SeasonStarts = { [WINTER_KEY]: { learned: 10, plays: 5, week: winterCal.week, avg: 0 } }

  it('새로 기억한 낱말 = 지금 learnedWords 수 − 스냅샷(0 이상) · 문턱에 닿은 등급만 reached', () => {
    const stage = seasonStage(winter, winterCal, { learnedWords: words(16) }, starts, [])
    expect(stage.newWords).toBe(6)
    expect(stage.tiers.map(tier => tier.at)).toEqual([3, 6, 10])
    expect(stage.tiers.map(tier => tier.reached)).toEqual([true, true, false])
    expect(stage.tiers.map(tier => tier.name)).toEqual(['첫 무대', '박수 무대', '주인공 무대'])
    expect(seasonStage(winter, winterCal, { learnedWords: words(4) }, starts, []).newWords).toBe(0)
  })

  it('놀이 횟수·논 날·시간이 아무리 많아도 새 낱말이 없으면 열리지 않는다', () => {
    const busy = growth({ learnedWords: words(10), daysThisWeek: 7, playDays: 300 }, 999)
    const stage = seasonView(winter, busy, [], [], {}, NOW, [], { starts })!.stage
    expect(stage.newWords).toBe(0)
    expect(stage.tiers.every(tier => !tier.reached)).toBe(true)
  })

  it('낱말 기록이나 스냅샷이 없으면 null — 0으로 꾸미지 않는다', () => {
    expect(seasonStage(winter, winterCal, {}, starts, []).newWords).toBeNull()
    expect(seasonStage(winter, winterCal, { learnedWords: words(20) }, {}, []).newWords).toBeNull()
    expect(seasonStage(winter, winterCal, { learnedWords: words(20) }, {}, []).tiers.every(tier => !tier.reached)).toBe(true)
  })

  it('스냅샷이 개인 속도를 담으면 문턱이 오르고(personal), 늦게 연 시즌은 짧은 기본값', () => {
    const fast: SeasonStarts = { [WINTER_KEY]: { learned: 15, plays: 100, avg: 10, week: winterCal.weeks - 9 } }
    const stage = seasonStage(winter, winterCal, { learnedWords: words(20) }, fast, [])
    expect(stage.tiers.map(tier => tier.at)).toEqual([5, 9, 15])
    expect(stage.personal).toBe(true)
    const late: SeasonStarts = { [WINTER_KEY]: { learned: 0, plays: 0, avg: 0, week: winterCal.weeks } }
    expect(seasonStage(winter, winterCal, { learnedWords: [] }, late, []).tiers.map(tier => tier.at)).toEqual([...STAGE_BASE.short])
  })

  it('받은 등급은 낱말 수와 무관하게 받음으로 남고, 도장(1 · 1 · 큰 도장 3)으로 시즌 도장에 더해진다', () => {
    const log = [stageKey('winter', 2026, 1), stageKey('winter', 2026, 3), stageKey('holiday', 2026, 2)]
    const stage = seasonStage(winter, winterCal, { learnedWords: words(10) }, starts, log)
    expect(stage.tiers.map(tier => tier.claimed)).toEqual([true, false, true])
    expect(stage.grade).toBe(3)
    expect(stageStamps(winter, 2026, log)).toBe(4)
    expect(stageStamps(holiday, 2026, log)).toBe(1)
    const plain = seasonView(winter, growth(), [], [], {}, NOW)!.stamps
    expect(seasonView(winter, growth(), [], [], {}, NOW, [], { stageLog: log })!.stamps).toBe(plain + 4)
  })
})

describe('공연 등급 기록 — 정리 · 지난 시즌 접기(받은 등급 집합 보존)', () => {
  it('바른 기록만 한 번씩 · 요약은 시즌마다 하나', () => {
    expect(cleanStageLog([stageKey('winter', 2026, 1), stageKey('winter', 2026, 1), 'stage:winter:2026:4', 'stage:nope:2026:1', 5, stageSumKey('autumn', 2026, 1), stageSumKey('autumn', 2026, 4)]))
      .toEqual([stageKey('winter', 2026, 1), 'stage-sum:autumn:2026:5'])
    expect(cleanStageLog('x')).toEqual([])
  })

  it('지난 시즌은 요약으로 접히고 이번 시즌 기록은 그대로 — 접어도 그 시즌 도장 수는 같다', () => {
    const saved = [stageKey('autumn', 2026, 1), stageKey('autumn', 2026, 3), stageKey('winter', 2026, 2)]
    const folded = foldStageLog(saved, NOW) as string[]
    expect(folded).toEqual([stageKey('winter', 2026, 2), 'stage-sum:autumn:2026:5'])
    expect(stageStamps(ev('autumn'), 2026, folded)).toBe(stageStamps(ev('autumn'), 2026, saved))
    expect(foldStageLog(folded, NOW)).toBe(folded)
  })
})
