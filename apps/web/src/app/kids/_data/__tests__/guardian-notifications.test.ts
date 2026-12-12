// apps/web/src/app/kids/_data/__tests__/guardian-notifications.test.ts
import { describe, expect, it } from 'vitest'
import { projectGuardianNotifications, unavailableGuardianNotifications, type GuardianNotificationInput } from '../guardian-notifications'
import { KIDS_COURSES } from '../catalog'
import { projectKidsRewards, unavailableKidsRewards, type KidsRewardInput } from '../rewards'

const now = new Date('2026-12-07T00:00:00Z') // Monday 09:00 KST, injected only.
const course = { id: 'sun-course', revision: '1', title: '해와 달 소리' }
const input = (): GuardianNotificationInput => ({ courses: [course], starts: [], progress: [], lastWeek: { from: '2026-11-30', to: '2026-12-06', activeSeconds: 0, completedCourses: 0, finishedBooks: 0, unitPasses: 0, exposedWords: [], independentCorrectWords: [] } })
const started = (at = '2026-12-06T01:00:00Z') => ({ course_id: course.id, revision: course.revision, started_at: at })
const completed = (at = '2026-12-06T01:10:00Z') => ({ course_id: course.id, revision: course.revision, completed_at: at })

describe('readonly guardian notification projection', () => {
  it('does not invent notifications for an empty known history', () => {
    expect(projectGuardianNotifications(input(), now)).toEqual({ available: true, generatedAt: now.toISOString(), entries: [], truncated: false })
  })
  it('emits revision-bound start/finish events in reverse time order with immutable IDs', () => {
    const data = input(); data.starts = [started()]; data.progress = [completed()]
    expect(projectGuardianNotifications(data, now).entries).toEqual([
      { id: 'course_completed:sun-course:1', kind: 'course_completed', at: '2026-12-06T01:10:00.000Z', courseId: course.id, revision: '1', courseTitle: course.title },
      { id: 'course_started:sun-course:1', kind: 'course_started', at: '2026-12-06T01:00:00.000Z', courseId: course.id, revision: '1', courseTitle: course.title },
    ])
  })
  it('deduplicates replayed sources to the earliest known event time regardless of order/offset spelling', () => {
    const data = input(); data.starts = [started('2026-12-06T01:01:00Z'), started('2026-12-06T10:00:00+09:00'), started()]; data.progress = [completed(), completed('2026-12-06T01:11:00Z')]
    const forward = projectGuardianNotifications(data, now)
    const reverse = projectGuardianNotifications({ ...data, starts: [...data.starts].reverse(), progress: [...data.progress].reverse() }, now)
    expect(forward).toEqual(reverse); expect(forward.entries).toHaveLength(2)
    expect(forward.entries[1].at).toBe('2026-12-06T01:00:00.000Z')
  })
  it('keeps historical revision titles separate and rejects conflicting bodies for the same identity', () => {
    const data = input(); data.courses = [course, { ...course, revision: '2', title: '새 제목' }]; data.starts = [started(), { ...started(), revision: '2' }]
    expect(projectGuardianNotifications(data, now).entries.map(entry => entry.kind !== 'weekly_report' ? entry.courseTitle : '')).toEqual([course.title, '새 제목'])
    data.courses = [course, { ...course, title: '본문 경합' }]
    expect(projectGuardianNotifications(data, now).available).toBe(false)
  })
  it('orders equal timestamps by a stable lexical ID, never caller order or locale', () => {
    const data = input(); data.starts = [started()]; data.progress = [completed(started().started_at)]
    expect(projectGuardianNotifications(data, now).entries.map(entry => entry.kind)).toEqual(['course_completed', 'course_started'])
  })
  it('omits future starts/completions but includes the exact injected instant', () => {
    const data = input(); data.starts = [started('2026-12-07T00:00:00.001Z')]; data.progress = [completed('2026-12-07T00:00:00.002Z')]
    expect(projectGuardianNotifications(data, now).entries).toEqual([])
    data.starts = [started(now.toISOString())]
    expect(projectGuardianNotifications(data, now).entries).toHaveLength(1)
  })
  it.each(['bad', '2026-12-06', '2026-02-30T01:00:00Z', '2026-12-06T24:01:00Z', '2026-12-06T01:00:00', '2026-12-06T01:00:00+24:00'])('fails closed on malformed source instant %s', at => {
    const data = input(); data.starts = [started(at)]
    expect(projectGuardianNotifications(data, now)).toEqual(unavailableGuardianNotifications(now))
  })
  it('fails closed on an unknown course/revision, absent revision/title or impossible chronology', () => {
    const data = input(); data.starts = [{ ...started(), revision: 'missing' }]
    expect(projectGuardianNotifications(data, now).available).toBe(false)
    data.starts = []; data.progress = [{ ...completed(), course_id: 'missing' }]
    expect(projectGuardianNotifications(data, now).available).toBe(false)
    data.courses = [{ ...course, title: ' ' }]; data.progress = []
    expect(projectGuardianNotifications(data, now).available).toBe(false)
    data.courses = [course]; data.starts = [started('2026-12-06T02:00:00Z')]; data.progress = [completed()]
    expect(projectGuardianNotifications(data, now).available).toBe(false)
  })
  it('returns honest unavailability for an invalid clock without manufacturing a timestamp', () => {
    expect(projectGuardianNotifications(input(), new Date('invalid'))).toEqual({ available: false, generatedAt: null, entries: [], truncated: false })
  })
  it('creates count-only weekly evidence at Monday09 KST, with exposure distinct from independent answers', () => {
    const data = input(); data.lastWeek = { ...data.lastWeek, completedCourses: 2, finishedBooks: 3, exposedWords: ['sun', 'moon'], independentCorrectWords: ['sun', 'sun'] }
    expect(projectGuardianNotifications(data, new Date('2026-12-06T23:59:59.999Z')).entries).toEqual([])
    expect(projectGuardianNotifications(data, now).entries).toEqual([{ id: 'weekly_report:2026-11-30:2026-12-06', kind: 'weekly_report', at: now.toISOString(), from: '2026-11-30', to: '2026-12-06', completedCourses: 2, finishedBooks: 3, independentCorrectWordCount: 1 }])
    data.lastWeek.independentCorrectWords = []
    expect(projectGuardianNotifications(data, now).entries[0]).toMatchObject({ independentCorrectWordCount: 0 })
  })
  it('allows weekly zero completion counts only when another actual period signal exists', () => {
    const data = input(); data.lastWeek.activeSeconds = 1
    expect(projectGuardianNotifications(data, now).entries[0]).toMatchObject({ kind: 'weekly_report', completedCourses: 0, finishedBooks: 0, independentCorrectWordCount: 0 })
  })
  it.each([{ from: '2026-11-29' }, { to: '2026-12-07' }, { from: '2026-02-30' }, { completedCourses: -1 }, { finishedBooks: 1.5 }, { activeSeconds: NaN }, { independentCorrectWords: ['Sun'] }])('does not fabricate weekly data from invalid/stale periods or counts %j', change => {
    const data = input(); data.lastWeek = { ...data.lastWeek, ...change }
    expect(projectGuardianNotifications(data, now).available).toBe(false)
  })
  it('preserves Monday09 readiness across the year boundary', () => {
    const data = input(); data.lastWeek = { ...data.lastWeek, from: '2026-12-28', to: '2027-01-03', finishedBooks: 1 }
    expect(projectGuardianNotifications(data, new Date('2027-01-03T23:59:59Z')).entries).toEqual([])
    expect(projectGuardianNotifications(data, new Date('2027-01-04T00:00:00Z')).entries[0]).toMatchObject({ kind: 'weekly_report', at: '2027-01-04T00:00:00.000Z' })
  })
  it('caps the newest30 after dedupe and explicitly reports truncation without mutating source', () => {
    const data = input(); data.courses = Array.from({ length: 31 }, (_, index) => ({ ...course, id: `course-${index}` })); data.starts = data.courses.map(item => ({ ...started(), course_id: item.id }))
    const before = structuredClone(data), feed = projectGuardianNotifications(data, now)
    expect(feed.entries).toHaveLength(30); expect(feed.truncated).toBe(true); expect(data).toEqual(before)
    const exact = projectGuardianNotifications({ ...data, starts: data.starts.slice(0, 30) }, now)
    expect(exact.truncated).toBe(false)
  })
  it('whitelists output and never forwards child IDs, answer keys/raw responses, words or audio', () => {
    const data = input(); data.starts = [{ ...started(), child_id: 'private-child', answers: [{ answer: 'secret' }], recording: 'blob:private' } as ReturnType<typeof started>]
    data.lastWeek.independentCorrectWords = ['sun']
    const serialized = JSON.stringify(projectGuardianNotifications(data, now))
    for (const forbidden of ['private-child', 'answers', 'secret', 'recording', 'blob:', 'independentCorrectWords', 'exposedWords']) expect(serialized).not.toContain(forbidden)
  })
  it('connects real reward projection while isolating a notification source failure from stars/progress', () => {
    const first = KIDS_COURSES[0]
    const data: KidsRewardInput = { courses: KIDS_COURSES, progress: [{ course_id: first.id, revision: first.revision, ordinal: 0, activity_index: 5, completed_at: '2026-12-06T01:10:00Z' }], quizzes: [], books: [], purchases: [], usage: [], starts: [{ course_id: first.id, revision: first.revision, started_at: '2026-12-06T01:00:00Z' }], settings: null, quizKeys: [], curriculum: { status: 'done_today', courseId: first.id, unitId: first.unitId!, activityIndex: 5, dayInUnit: 1, completedCourseIds: [first.id], quizAttemptNo: 1 } }
    const state = projectKidsRewards(data, now)
    expect(state.notifications?.available).toBe(true); expect(state.notifications?.entries).toHaveLength(3); expect(state.earnedStars).toBe(3)
    const broken = projectKidsRewards({ ...data, starts: [{ ...data.starts[0], revision: 'unknown' }] }, now)
    expect(broken.available).toBe(true); expect(broken.earnedStars).toBe(3); expect(broken.notifications?.available).toBe(false)
    expect(unavailableKidsRewards(now).notifications).toEqual(unavailableGuardianNotifications(now))
  })
})
