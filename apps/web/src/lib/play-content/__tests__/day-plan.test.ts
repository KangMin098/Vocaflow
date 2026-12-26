// apps/web/src/lib/play-content/__tests__/day-plan.test.ts
import { describe, expect, it } from 'vitest'
import { dayBudget, guardianChoseLimit, lastActivityDeferred, mayContinueCourse, planDay, youngChild, type CourseGateInput } from '../day-plan'
import { PLAY_STAGES, type PlayStage } from '../stages'

describe('dayBudget (PLAY_METHOD_ALIGNMENT §3.2)', () => {
  const unchosen = { storedLimit: 30, chosen: false, schoolGrade: 2 }
  it('stage defaults 15·20·25·30 when the guardian has not chosen', () => {
    expect(PLAY_STAGES.map(stage => dayBudget({ ...unchosen, stage }).minutes)).toEqual([15, 20, 25, 30])
    expect(dayBudget({ ...unchosen, stage: '다' }).source).toBe('stage')
  })
  it('a guardian-chosen value wins, even above or below the stage default', () => {
    expect(dayBudget({ stage: '가', storedLimit: 45, chosen: true, schoolGrade: 0 })).toEqual({ minutes: 45, serverMinutes: 45, source: 'guardian' })
    expect(dayBudget({ stage: '라', storedLimit: 15, chosen: true, schoolGrade: 4 }).minutes).toBe(15)
    expect(dayBudget({ stage: '라', storedLimit: 30, chosen: true, schoolGrade: 4 })).toEqual({ minutes: 30, serverMinutes: 30, source: 'guardian' })
  })
  it('legacy rows (no chosen column or false): 15·45 were picked by a guardian, 30 is the default', () => {
    expect(guardianChoseLimit(45, null)).toBe(true)
    expect(guardianChoseLimit(15, false)).toBe(true)
    expect(guardianChoseLimit(30, null)).toBe(false)
    expect(guardianChoseLimit(null, null)).toBe(false)
    expect(guardianChoseLimit(20, null)).toBe(false)
    expect(dayBudget({ stage: '다', storedLimit: 45, chosen: null, schoolGrade: 1 }).minutes).toBe(45)
  })
  it('5~6세 (stage 가 or school grade 0): default never above 20', () => {
    expect(youngChild('가', null)).toBe(true)
    expect(youngChild('다', 0)).toBe(true)
    expect(youngChild('다', 1)).toBe(false)
    expect(youngChild(null, null)).toBe(false)
    expect(dayBudget({ stage: '다', storedLimit: 30, chosen: false, schoolGrade: 0 }).minutes).toBe(20)
    expect(dayBudget({ stage: '라', storedLimit: null, chosen: null, schoolGrade: 0 }).minutes).toBe(20)
    expect(dayBudget({ stage: '나', storedLimit: 30, chosen: false, schoolGrade: 0 }).minutes).toBe(20)
    expect(dayBudget({ stage: '가', storedLimit: 30, chosen: false, schoolGrade: 0 }).minutes).toBe(15)
  })
  it('never longer than the server gate; no settings row → server 30', () => {
    expect(dayBudget({ stage: '라', storedLimit: null, chosen: null, schoolGrade: 3 })).toEqual({ minutes: 30, serverMinutes: 30, source: 'stage' })
    expect(dayBudget({ stage: '라', storedLimit: 99, chosen: null, schoolGrade: 3 })).toEqual({ minutes: 30, serverMinutes: 30, source: 'stage' })
    for (const stage of PLAY_STAGES) for (const storedLimit of [15, 30, 45, null]) for (const chosen of [true, false, null]) {
      const budget = dayBudget({ stage, storedLimit, chosen, schoolGrade: null })
      expect(budget.minutes).toBeLessThanOrEqual(budget.serverMinutes)
    }
  })
  it('unknown stage → server value as before', () => {
    expect(dayBudget({ stage: null, storedLimit: 30, chosen: false, schoolGrade: 0 })).toEqual({ minutes: 30, serverMinutes: 30, source: 'server' })
  })
})

describe('planDay (§3.2)', () => {
  const both = { hasCourse: true, hasBook: true }
  it('default budgets: 가 10+5, 나 12+8, 다 12+13, 라 10+20; nothing deferred', () => {
    const plans = PLAY_STAGES.map(stage => planDay(stage, [15, 20, 25, 30][PLAY_STAGES.indexOf(stage)], both))
    expect(plans.map(plan => [plan.courseMinutes, plan.bookMinutes])).toEqual([[10, 5], [12, 8], [12, 13], [10, 20]])
    expect(plans.map(plan => plan.deferLastActivity)).toEqual([false, false, false, false])
  })
  it('order: 가·나 course then book, 다·라 book then course with course carry-over', () => {
    expect(planDay('나', 20, both).steps).toEqual(['course', 'today-book'])
    expect(planDay('다', 25, both)).toMatchObject({ steps: ['today-book', 'course'], carryCourse: true })
    expect(planDay('가', 15, both).carryCourse).toBe(false)
  })
  it('budget 15 in all four stages: the book always keeps a share (never pushed to the next day)', () => {
    const plans = Object.fromEntries(PLAY_STAGES.map(stage => [stage, planDay(stage, 15, both)])) as Record<PlayStage, ReturnType<typeof planDay>>
    for (const stage of PLAY_STAGES) {
      expect(plans[stage].steps).toContain('today-book')
      expect(plans[stage].bookMinutes).toBeGreaterThan(0)
      expect(plans[stage].bookMinutes + plans[stage].courseMinutes).toBe(15)
    }
    expect(plans.가).toMatchObject({ bookMinutes: 5, courseMinutes: 10, deferLastActivity: false })
    expect(plans.나).toMatchObject({ bookMinutes: 6, courseMinutes: 9, deferLastActivity: true })
    expect(plans.다).toMatchObject({ bookMinutes: 8, courseMinutes: 7, deferLastActivity: false, carryCourse: true })
    expect(plans.라).toMatchObject({ bookMinutes: 10, courseMinutes: 5, deferLastActivity: false, carryCourse: true })
  })
  it('deferral boundary for 나: 19 defers, 20 does not; 가 at 14 defers', () => {
    expect(planDay('나', 19, both).deferLastActivity).toBe(true)
    expect(planDay('나', 20, both).deferLastActivity).toBe(false)
    expect(planDay('가', 14, both).deferLastActivity).toBe(true)
    expect(planDay('나', 45, both).deferLastActivity).toBe(false)
  })
  it('no book: whole budget to the course, nothing deferred; no course (open sea): whole budget to books', () => {
    expect(planDay('나', 15, { hasCourse: true, hasBook: false })).toMatchObject({ steps: ['course'], courseMinutes: 15, bookMinutes: 0, deferLastActivity: false, carryCourse: false })
    expect(planDay('라', 30, { hasCourse: false, hasBook: true })).toMatchObject({ steps: ['today-book'], courseMinutes: 0, bookMinutes: 30 })
    expect(planDay('라', 30, { hasCourse: false, hasBook: false }).steps).toEqual([])
  })
  it('odd budgets are floored and never negative', () => {
    expect(planDay('다', 0, both)).toMatchObject({ bookMinutes: 0, courseMinutes: 0 })
    expect(planDay('다', -5, both)).toMatchObject({ bookMinutes: 0, courseMinutes: 0 })
    expect(planDay('다', Number.NaN, both)).toMatchObject({ bookMinutes: 0, courseMinutes: 0 })
    expect(planDay('라', 45.9, both)).toMatchObject({ bookMinutes: 30, courseMinutes: 15 })
  })
})

describe('mayContinueCourse (course carry-over)', () => {
  const gate = (extra: Partial<CourseGateInput>): CourseGateInput => ({ order: 'course-first', deferLastActivity: false, bookMinutes: 5, limitReached: false, remainingSeconds: 600, status: 'course', activityIndex: 2, activityCount: 5, started: true, ...extra })
  it('quiz and support always continue', () => {
    for (const order of ['course-first', 'book-first'] as const) for (const status of ['quiz', 'support']) expect(mayContinueCourse(gate({ order, status, limitReached: true, deferLastActivity: true }))).toBe(true)
  })
  it('book-first: stops at the limit (rest tomorrow), even mid-course', () => {
    expect(mayContinueCourse(gate({ order: 'book-first', limitReached: true }))).toBe(false)
    expect(mayContinueCourse(gate({ order: 'book-first', limitReached: false }))).toBe(true)
  })
  it('course-first: a started course still finishes past the limit (as before)', () => {
    expect(mayContinueCourse(gate({ limitReached: true }))).toBe(true)
    expect(mayContinueCourse(gate({ limitReached: true, activityIndex: 0, started: false }))).toBe(false)
  })
  it('course-first short budget: the last activity waits for tomorrow when remaining < book share', () => {
    const last = { deferLastActivity: true, activityIndex: 4, activityCount: 5 }
    expect(lastActivityDeferred(gate({ ...last, remainingSeconds: 299 }))).toBe(true)
    expect(mayContinueCourse(gate({ ...last, remainingSeconds: 299 }))).toBe(false)
    expect(mayContinueCourse(gate({ ...last, remainingSeconds: 300 }))).toBe(true)
    expect(mayContinueCourse(gate({ ...last, remainingSeconds: 0, deferLastActivity: false, limitReached: true }))).toBe(true)
    expect(mayContinueCourse(gate({ ...last, activityIndex: 3, remainingSeconds: 0, limitReached: true }))).toBe(true)
    // a one-activity course is never emptied
    expect(lastActivityDeferred(gate({ deferLastActivity: true, activityIndex: 0, activityCount: 1, remainingSeconds: 0 }))).toBe(false)
  })
})
