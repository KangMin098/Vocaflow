// apps/web/src/lib/play-content/__tests__/growth-badges.test.ts
// 업적 배지판: 실제 기록 → 배지 · 기록이 줄어도 바닥값으로 받은 배지가 남는다 · 처음 보는 기기는 축하하지 않는다
import { describe, expect, it } from 'vitest'
import { BADGES, badgeBoard, badgeEarned, badgeRecord, earnedBadges, mergeBadgeFloor, newBadges, parseBadgeFloor, sameBadgeFloor } from '../growth-badges'
import type { GrowthWeek, PlayGrowth } from '../growth'

const s = (total: number) => ({ total, today: 0, week: 0 })
const week = (start: number, listening: number | null): GrowthWeek => ({ start, skills: { listen: 1, speak: 0, read: 0, write: 0 }, listening })
function growth(over: Partial<PlayGrowth> = {}, totals: [number, number, number, number] = [0, 0, 0, 0]): PlayGrowth {
  return {
    skills: { listen: s(totals[0]), speak: s(totals[1]), read: s(totals[2]), write: s(totals[3]) },
    words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, ...over,
  }
}
const ids = (list: { id: string }[]) => list.map(badge => badge.id)

describe('기록 → 배지', () => {
  it('낱말 사다리 · 논 날 · 가지 꽃·열매 · 듣기 문턱 주를 실제 값에서만 준다', () => {
    const g = growth({ words: { known: 25, learned: 32, met: 60, next: 60, previous: 30 }, playDays: 15, weeks: [week(93, 72), week(100, 60)], listening: { week: 60, lastWeek: 72 } }, [120, 40, 210, 5])
    const floor = mergeBadgeFloor(null, badgeRecord(g))
    const earned = ids(earnedBadges(floor))
    // learned(32) 기준 — known(25)이 아니다
    expect(earned.filter(id => id.startsWith('words-'))).toEqual(['words-10', 'words-30'])
    expect(earned.filter(id => id.startsWith('days-'))).toEqual(['days-7', 'days-14'])
    // 읽기 210 → 열매(5단계) · 듣기 120 이지만 이번 주 60%라 문턱에 막혀 꽃이 아니다 · 말하기 40 → 줄기(3) — 꽃 아님
    expect(earned.filter(id => /^(listen|speak|read|write)-\d/.test(id))).toEqual(['read-4', 'read-5'])
    expect(earned.filter(id => id.startsWith('listen-week'))).toEqual(['listen-week-1'])
    // 다시 떠올리기 기록이 없으면 그 묶음을 세지도 그리지도 않는다
    expect(floor.recall).toBeNull()
    expect(badgeBoard(floor, badgeRecord(g)).families.map(view => view.family)).toEqual(['words', 'days', 'skills', 'listen'])
  })

  it('다음 배지까지 n: 묶음마다 남은 수, 전체는 곧 받을 것(남은 비율이 가장 작은 것)', () => {
    const g = growth({ words: { known: 55, learned: 55, met: 80, next: 60, previous: 30 }, playDays: 13 }, [95, 0, 0, 0])
    const record = badgeRecord(g, 8)
    const board = badgeBoard(mergeBadgeFloor(null, record), record)
    const next = Object.fromEntries(board.families.map(view => [view.family, view.next && [view.next.badge.id, view.next.left, view.next.unit, view.next.gate]]))
    expect(next).toEqual({ words: ['words-60', 5, '개', false], days: ['days-14', 1, '일', false], skills: ['listen-4', 5, '번', false], listen: ['listen-week-1', 1, '주', false], recall: ['recall-10', 2, '번', false] })
    // 남은 비율: 낱말 5/60 · 논 날 1/14 · 듣기 꽃 5/100 · 듣기 주 1/1 · 떠올리기 2/10 → 듣기 꽃
    expect(board.next?.badge.id).toBe('listen-4')
    expect(board.next?.text).toBe('듣기 꽃까지 놀이 5번')
    expect(board.total).toBe(BADGES.length)
  })

  it('놀이 수는 찼는데 듣기 정답률 문턱에 막히면 「70% 넘으면」으로 알린다', () => {
    const g = growth({ listening: { week: 62, lastWeek: null } }, [130, 0, 0, 0])
    const record = badgeRecord(g)
    const skills = badgeBoard(mergeBadgeFloor(null, record), record).families.find(view => view.family === 'skills')!
    expect(skills.next).toMatchObject({ gate: true, left: 0, text: '듣기 꽃까지 듣기 한 번에 70%' })
  })

  it('주 기록이 없는 옛 값은 이번 주·지난주 정답률로 센다', () => {
    expect(badgeRecord(growth({ listening: { week: 71, lastWeek: 80 } })).listenCount).toBe(2)
    expect(badgeRecord(growth({ listening: { week: 69, lastWeek: null } })).listenCount).toBe(0)
  })
})

describe('줄지 않는 바닥값', () => {
  it('기록이 줄어도(기억 낱말·듣기 문턱 재막힘·4주 창 밖으로 밀린 주) 받은 배지는 남는다', () => {
    const before = growth({ words: { known: 64, learned: 64, met: 90, next: 100, previous: 60 }, playDays: 31, weeks: [week(86, 75), week(93, 80), week(100, 72)], listening: { week: 72, lastWeek: 80 } }, [110, 0, 0, 0])
    const floor = mergeBadgeFloor(null, badgeRecord(before, 12))
    expect(ids(earnedBadges(floor))).toEqual(expect.arrayContaining(['words-60', 'days-30', 'listen-4', 'listen-week-1', 'recall-10']))
    // 서버 값이 잠시 작아지고(learned 64 → 20), 듣기가 다시 막히고, 70% 주가 4주 창 밖으로 밀리고, 떠올리기 기록을 못 받았다
    const after = growth({ words: { known: 20, learned: 20, met: 90, next: 30, previous: 10 }, playDays: 3, weeks: [week(107, 40), week(114, 30)], listening: { week: 30, lastWeek: 40 } }, [110, 0, 0, 0])
    const kept = mergeBadgeFloor(floor, badgeRecord(after, null))
    expect(kept).toMatchObject({ words: 64, days: 31, recall: 12 })
    expect(kept.stages.listen).toBe(4)
    expect(kept.listenWeeks).toEqual([86, 93, 100])
    expect(ids(earnedBadges(kept))).toEqual(ids(earnedBadges(floor)))
    expect(newBadges(floor, kept)).toEqual([])
    // 새로 넘은 이정표만 「받는 순간」이다 — 새 70% 주가 쌓이면 4주 배지까지 센다
    const more = mergeBadgeFloor(kept, badgeRecord(growth({ words: { known: 101, learned: 101, met: 130, next: 150, previous: 100 }, playDays: 31, weeks: [week(121, 90), week(128, 71)], listening: { week: 71, lastWeek: 90 } }, [110, 0, 0, 0])))
    expect(ids(newBadges(kept, more))).toEqual(['words-100', 'listen-week-4'])
  })

  it('처음 보는 기기(앞 바닥값 없음)는 축하하지 않고 기준만 잡는다', () => {
    const floor = mergeBadgeFloor(null, badgeRecord(growth({ words: { known: 40, learned: 40, met: 50, next: 60, previous: 30 } })))
    expect(earnedBadges(floor).length).toBeGreaterThan(0)
    expect(newBadges(null, floor)).toEqual([])
  })

  it('저장 값 읽기: 모양이 다르면 없는 것으로 보고, 음수·소수·중복을 정리한다', () => {
    expect(parseBadgeFloor(null)).toBeNull()
    expect(parseBadgeFloor({ v: 2 })).toBeNull()
    expect(parseBadgeFloor({ v: 1, words: 3 })).toBeNull()
    const floor = parseBadgeFloor({ v: 1, words: 31.7, days: -4, stages: { listen: 4, speak: 'x', read: 9 }, listenWeeks: [100, 93, 100, 'x'], listenCount: 1, recall: null })!
    expect(floor).toEqual({ v: 1, words: 31, days: 0, stages: { listen: 4, speak: 0, read: 5, write: 0 }, listenWeeks: [93, 100], listenCount: 2, recall: null })
    expect(sameBadgeFloor(floor, parseBadgeFloor(JSON.parse(JSON.stringify(floor))))).toBe(true)
    expect(badgeEarned(BADGES.find(badge => badge.id === 'words-30')!, floor)).toBe(true)
  })
})
