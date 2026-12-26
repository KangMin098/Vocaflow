// apps/web/src/app/kids/_data/__tests__/rewards.test.ts
import { describe, expect, it } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { boundedUsageInterval, kidsBookIdentity, previousKstWeek, projectKidsRewards, unavailableKidsRewards, usageSeconds, type KidsBookReceipt, type KidsRewardInput, type KidsUsageReceipt } from '../rewards'

const now = new Date('2026-12-07T03:00:00Z')
const input = (): KidsRewardInput => ({ courses: KIDS_COURSES, progress: [], quizzes: [], books: [], purchases: [], usage: [], starts: [], settings: null, quizKeys: [], curriculum: { status: 'course', unitId: 'sky-things', dayInUnit: 1, courseId: KIDS_COURSES[0].id, activityIndex: 0, completedCourseIds: [], quizAttemptNo: 1 } })
const usage = (start: string, end: string, sequence = 1): KidsUsageReceipt => ({ session_id: 'session', sequence, active: true, received_at: end, interval_start: start, interval_end: end })
const book = (courseIndex: number, at: string, id: string): KidsBookReceipt => {
  const course = KIDS_COURSES[courseIndex], identity = kidsBookIdentity(course)
  return { read_id: id, course_id: course.id, revision: course.revision, book_id: identity.bookId, page_count: identity.pages, opened_at: at, page_receipts: Array.from({ length: identity.pages }, (_, page) => ({ page, at })), completed_at: at }
}
function fullLimit(): KidsUsageReceipt[] { return Array.from({ length: 60 }, (_, i) => usage(new Date(now.getTime() - (60 - i) * 30000).toISOString(), new Date(now.getTime() - (59 - i) * 30000).toISOString(), i + 1)) }

describe('Kids raw reward and guardian projections', () => {
  it('projects mission footprints without adding stars, mastery or stored counters', () => {
    const data = input()
    data.progress = [{ course_id: KIDS_COURSES[0].id, revision: '1', ordinal: 0, activity_index: 5, completed_at: now.toISOString() }]
    const state = projectKidsRewards(data, now)
    expect(state.mission).toMatchObject({ available: true, todayComplete: true, completedDays: ['2026-12-07'], targetDays: 5 })
    expect(state.earnedStars).toBe(3)
    expect(state.balance).toBe(3)
    expect(state.report.exposureOnly).toBe(true)
    expect(unavailableKidsRewards(now).mission).toEqual({ available: false })
  })
  it('projects KST month/calendar and actual read count without multiplying stars',()=>{
    const data=input();data.books=[book(0,'2026-11-30T15:00:00Z','a'),book(0,'2026-12-07T00:00:00Z','b'),book(0,'2026-12-07T01:00:00Z','c')]
    data.usage=[usage('2026-11-30T14:59:50Z','2026-11-30T15:00:10Z')]
    const state=projectKidsRewards(data,now)
    expect(state.report.month).toMatchObject({from:'2026-12-01',to:'2026-12-07',finishedBooks:2,activeSeconds:10})
    expect(state.report.calendar).toHaveLength(7)
    expect(state.report.calendar?.[0]).toMatchObject({date:'2026-12-01',finishedBooks:1,activeSeconds:10})
    expect(state.report.bookReadCounts).toEqual({'sun-moon':3})
    expect(state.earnedStars).toBe(2)
  })
  it('grants course three, first unit pass five, and one per book per KST day', () => {
    const data = input()
    data.progress = [{ course_id: KIDS_COURSES[0].id, revision: '1', ordinal: 0, activity_index: 5, completed_at: now.toISOString() }]
    const receipt = { id: 'quiz', unit_id: 'sky-things', revision: '1', attempt_no: 1, answers: [], score: 4, assisted: false, submitted_at: now.toISOString(), support_answers: [], support_completed_at: null }
    data.quizzes = [receipt, { ...receipt, id: 'retry', attempt_no: 2, score: 5, assisted: true }]
    data.books = [book(5, now.toISOString(), 'a'), book(6, now.toISOString(), 'b'), book(5, '2026-12-06T14:59:59Z', 'c')]
    const state = projectKidsRewards(data, now)
    expect(state.earnedStars).toBe(10)
    expect(state.report.today.finishedBooks).toBe(1)
    expect(state.report.lastWeek.finishedBooks).toBe(1)
  })
  it('reports only first independent correct responses; retry pass is not mastery', () => {
    const data = input()
    data.quizKeys = [{ unitId: 'sky-things', questions: [{ id: 'q1', answer: 'sun' }, { id: 'q2', answer: 'moon' }] }]
    const first = { id: 'quiz', unit_id: 'sky-things', revision: '1', attempt_no: 1, answers: [{ questionId: 'q1', choiceWord: 'sun' }, { questionId: 'q2', choiceWord: 'sun' }], score: 1, assisted: false, submitted_at: now.toISOString(), support_answers: [], support_completed_at: now.toISOString() }
    data.quizzes = [first, { ...first, id: 'retry', attempt_no: 2, assisted: true, score: 5, answers: [{ questionId: 'q2', choiceWord: 'moon' }] }]
    const state = projectKidsRewards(data, now)
    expect(state.earnedStars).toBe(5)
    expect(state.report.today.independentCorrectWords).toEqual(['sun'])
    expect(state.report.exposureOnly).toBe(true)
  })
  it('uses the receipt revision when an authored quiz key changes later',()=>{
    const data=input()
    data.quizKeys=[{unitId:'sky-things',revision:'2',questions:[{id:'q1',answer:'moon'}]},{unitId:'sky-things',revision:'1',questions:[{id:'q1',answer:'sun'}]}]
    data.quizzes=[{id:'first',unit_id:'sky-things',revision:'1',attempt_no:1,answers:[{questionId:'q1',choiceWord:'sun'}],score:1,assisted:false,submitted_at:now.toISOString(),support_answers:[],support_completed_at:null}]
    expect(projectKidsRewards(data,now).report.today.independentCorrectWords).toEqual(['sun'])
  })
  it('book-only exposure does not claim every activity word', () => {
    const data = input(); data.books = [book(0, now.toISOString(), 'a')]
    const result = projectKidsRewards(data, now)
    expect(result.report.today.completedCourses).toBe(0)
    expect(result.report.today.exposedWords).toEqual(['sun', 'moon'])
    expect(result.report.today.independentCorrectWords).toEqual([])
  })
  it('uses previous full Monday–Sunday across KST midnight and year boundaries', () => {
    expect(previousKstWeek(now)).toEqual({ from: '2026-11-30', to: '2026-12-06' })
    expect(previousKstWeek(new Date('2026-12-06T14:59:59Z'))).toEqual({ from: '2026-11-23', to: '2026-11-29' })
    expect(previousKstWeek(new Date('2027-01-04T00:00:00Z'))).toEqual({ from: '2026-12-28', to: '2027-01-03' })
  })
  it('unions duplicate and overlapping tabs, clipping at KST midnight', () => {
    const row = usage('2026-12-06T14:59:50Z', '2026-12-06T15:00:20Z')
    expect(usageSeconds([row, row, usage('2026-12-06T15:00:10Z', '2026-12-06T15:00:30Z')], '2026-12-07', '2026-12-07')).toBe(30)
    expect(usageSeconds([row], '2026-12-06', '2026-12-06')).toBe(10)
  })
  it('rejects invalid interval duration, inactive credit and incomplete intervals', () => {
    expect(() => usageSeconds([usage('2026-12-07T00:00:00Z', '2026-12-07T00:01:00Z')], '2026-12-07', '2026-12-07')).toThrow()
    expect(() => usageSeconds([{ ...usage('2026-12-07T00:00:00Z', '2026-12-07T00:00:10Z'), active: false }], '2026-12-07', '2026-12-07')).toThrow()
    expect(() => usageSeconds([{ ...usage('2026-12-07T00:00:00Z', '2026-12-07T00:00:10Z'), interval_end: null }], '2026-12-07', '2026-12-07')).toThrow()
  })
  it('caps heartbeats to thirty seconds and rejects stale/hidden time', () => {
    expect(boundedUsageInterval('2026-12-07T02:59:20Z', null, now, true)).toEqual({ start: '2026-12-07T02:59:30.000Z', end: now.toISOString() })
    expect(boundedUsageInterval('2026-12-07T02:59:00Z', null, now, true)).toBeNull()
    expect(boundedUsageInterval('2026-12-07T02:59:50Z', null, now, false)).toBeNull()
    expect(boundedUsageInterval('2026-12-07T02:59:30Z', '2026-12-07T02:59:55Z', now, true)?.start).toBe('2026-12-07T02:59:55.000Z')
    expect(boundedUsageInterval(now.toISOString(), null, now, true)).toBeNull()
  })
  it('defaults to thirty and blocks new entry while preserving raw zero-cursor start', () => {
    const data = input(); data.usage = fullLimit()
    expect(projectKidsRewards(data, now).timeBudget).toMatchObject({ limitMinutes: 30, usedSeconds: 1800, mayStartCourse: false, mayContinueCourse: false, mayStartFreeActivity: false })
    data.starts = [{ course_id: data.curriculum.courseId!, revision: '1', started_at: '2026-12-07T00:00:00Z' }]
    expect(projectKidsRewards(data, now).timeBudget.mayContinueCourse).toBe(true)
    data.starts = []; data.curriculum.activityIndex = 1
    expect(projectKidsRewards(data, now).timeBudget.mayContinueCourse).toBe(true)
    data.curriculum.activityIndex = 0; data.curriculum.status = 'quiz'
    expect(projectKidsRewards(data, now).timeBudget.mayContinueCourse).toBe(true)
    data.settings = { daily_limit: 45, equipped: {} }
    expect(projectKidsRewards(data, now).timeBudget.remainingSeconds).toBe(900)
  })
  it('day plan (PLAY_METHOD_ALIGNMENT §3.2): stage default under the server limit, guardian choice wins, 다·라 stop the course at the limit', () => {
    const data = input(); data.usage = fullLimit()
    // 나 기본 20분 — 30분 서버 값보다 짧은 쪽, limitMinutes 는 서버 값 그대로(보호자 저장 확인용)
    data.day = { stage: '나', schoolGrade: 1 }
    expect(projectKidsRewards(data, now).timeBudget).toMatchObject({ limitMinutes: 30, planMinutes: 20, budgetSource: 'stage', stage: '나', dayOrder: 'course-first', remainingSeconds: 0, limitReached: true, mayStartTodayBook: true })
    data.settings = { daily_limit: 45, equipped: {}, daily_limit_chosen: true }
    expect(projectKidsRewards(data, now).timeBudget).toMatchObject({ limitMinutes: 45, planMinutes: 45, budgetSource: 'guardian', remainingSeconds: 900, limitReached: false })
    data.settings = { daily_limit: 30, equipped: {}, daily_limit_chosen: false }
    data.day = { stage: '다', schoolGrade: 2 }; data.curriculum.activityIndex = 2
    expect(projectKidsRewards(data, now).timeBudget).toMatchObject({ planMinutes: 25, dayOrder: 'book-first', mayContinueCourse: false })
    data.day = { stage: '나', schoolGrade: 2 }
    expect(projectKidsRewards(data, now).timeBudget.mayContinueCourse).toBe(true)
    data.day = { stage: '라', schoolGrade: 0 }
    expect(projectKidsRewards(data, now).timeBudget.planMinutes).toBe(20)
  })
  it('uses fixed prices and owned matching equipment, rejecting overdraw and duplicate purchase', () => {
    const data = input(); data.purchases = [{ item_id: 'shell-seat', price: 3, purchased_at: now.toISOString() }]
    expect(() => projectKidsRewards(data, now)).toThrow('balance')
    data.progress = [{ course_id: KIDS_COURSES[0].id, revision: '1', ordinal: 0, activity_index: 5, completed_at: now.toISOString() }]
    data.settings = { daily_limit: 15, equipped: { seat: 'shell-seat' } }
    expect(projectKidsRewards(data, now).balance).toBe(0)
    data.settings.equipped = { lamp: 'shell-seat' }
    expect(() => projectKidsRewards(data, now)).toThrow('equipment')
    data.settings.equipped = {}; data.purchases = [...data.purchases, ...data.purchases]
    expect(() => projectKidsRewards(data, now)).toThrow('purchase')
  })
  it('fails closed on unavailable data without blocking a course already in progress', () => {
    expect(unavailableKidsRewards(now)).toMatchObject({ available: false, timeBudget: { mayStartCourse: false, mayStartFreeActivity: false, mayContinueCourse: true } })
    const data = input(); data.curriculum.courseId = null
    expect(projectKidsRewards(data, now).report.nextWords).toEqual([])
  })
})
