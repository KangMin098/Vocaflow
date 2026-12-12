// apps/web/src/lib/play-content/__tests__/growth-today-goal.test.ts
// 오늘 목표 한 줄(「오늘 2/3 · 이번 주 4일」) · 오늘 미션 완료 반응(하루 한 번) · 지난주 대비 자기 비교 — 모두 실제 기록에서만.
import { describe, expect, it } from 'vitest'
import { todayGoal, todayGoalCheer, weekSkillGains, type PlayGrowth, type Skill } from '../growth'

const growth = (today: Partial<Record<Skill, number>>, over: Partial<PlayGrowth> = {}): PlayGrowth => ({
  skills: {
    listen: { total: 10, today: today.listen ?? 0, week: 0 }, speak: { total: 10, today: today.speak ?? 0, week: 0 },
    read: { total: 10, today: today.read ?? 0, week: 0 }, write: { total: 10, today: today.write ?? 0, week: 0 },
  },
  words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 4, ...over,
})
const MISSIONS: Skill[][] = [['listen', 'write'], ['speak'], ['read']]
const week = (start: number, n: [number, number, number, number]) => ({ start, skills: { listen: n[0], speak: n[1], read: n[2], write: n[3] }, listening: null })

describe('todayGoal', () => {
  it('counts a mission only when one of its skills was played today', () => {
    expect(todayGoal(growth({ write: 1, read: 2 }), MISSIONS)).toEqual({ done: 2, total: 3, complete: false, days: 4 })
    expect(todayGoal(growth({ listen: 1, speak: 1, read: 1 }), MISSIONS)).toEqual({ done: 3, total: 3, complete: true, days: 4 })
  })
  it('keeps week days inside 0..7 and never calls an empty mission list complete', () => {
    expect(todayGoal(growth({}, { daysThisWeek: 9 }), MISSIONS).days).toBe(7)
    expect(todayGoal(growth({ listen: 1 }), []).complete).toBe(false)
  })
})

describe('todayGoalCheer', () => {
  it('reacts once on the day the missions are complete', () => {
    expect(todayGoalCheer(null, true, 500)).toEqual({ next: 500, cheer: true })
    expect(todayGoalCheer(499, true, 500)).toEqual({ next: 500, cheer: true })
    expect(todayGoalCheer(500, true, 500)).toEqual({ next: 500, cheer: false })
  })
  it('does not react or move the record while missions are not complete', () => {
    expect(todayGoalCheer(499, false, 500)).toEqual({ next: 499, cheer: false })
    expect(todayGoalCheer(Number.NaN, false, 500)).toEqual({ next: null, cheer: false })
  })
})

describe('weekSkillGains', () => {
  it('lists only the skills that grew since last week', () => {
    expect(weekSkillGains(growth({}, { weeks: [week(93, [2, 1, 3, 0]), week(100, [5, 1, 2, 4])] }))).toEqual([{ skill: 'listen', n: 3 }, { skill: 'write', n: 4 }])
  })
  it('is empty when nothing grew, and null without a last week to compare with', () => {
    expect(weekSkillGains(growth({}, { weeks: [week(93, [4, 4, 4, 4]), week(100, [1, 4, 0, 2])] }))).toEqual([])
    expect(weekSkillGains(growth({}, { weeks: [week(100, [3, 0, 0, 0])] }))).toBeNull()
    expect(weekSkillGains(growth({}, { weeks: [week(93, [0, 0, 0, 0]), week(100, [3, 0, 0, 0])] }))).toBeNull()
    expect(weekSkillGains(growth({}))).toBeNull()
  })
})
