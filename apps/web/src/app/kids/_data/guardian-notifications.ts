// apps/web/src/app/kids/_data/guardian-notifications.ts
import type { KidsCourse } from '@/components/kids/contracts'
import type { CurriculumProgress } from './curriculum'
import type { KidsCourseStart, KidsReportPeriod } from './rewards'

export type GuardianNotification =
  | { id: string; kind: 'course_started' | 'course_completed'; at: string; courseId: string; revision: string; courseTitle: string }
  | { id: string; kind: 'weekly_report'; at: string; from: string; to: string; completedCourses: number; finishedBooks: number; independentCorrectWordCount: number }
/** At most the latest 30 derived in-app entries; no delivery/read state is persisted. */
export interface GuardianNotificationFeed { available: boolean; generatedAt: string | null; entries: GuardianNotification[]; truncated: boolean }
export interface GuardianNotificationInput {
  courses: readonly Pick<KidsCourse, 'id' | 'revision' | 'title'>[]
  starts: readonly KidsCourseStart[]
  progress: readonly Pick<CurriculumProgress, 'course_id' | 'revision' | 'completed_at'>[]
  lastWeek: KidsReportPeriod
}
export const GUARDIAN_NOTIFICATION_LIMIT = 30
const DAY = 86400000, KST = 9 * 3600000
const address = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(value)
const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
function date(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid report date')
  const ms = Date.parse(`${value}T00:00:00Z`)
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) throw new Error('Invalid report date')
  return ms
}
function instant(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)) throw new Error('Invalid source time')
  date(value.slice(0, 10))
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) throw new Error('Invalid source time')
  return ms
}
export function unavailableGuardianNotifications(now: Date): GuardianNotificationFeed {
  return { available: false, generatedAt: Number.isFinite(now.getTime()) ? now.toISOString() : null, entries: [], truncated: false }
}

/** Pure readonly projection. Exposure and independent correct counts never assert mastery. */
export function projectGuardianNotifications(input: GuardianNotificationInput, now: Date): GuardianNotificationFeed {
  try {
    const nowMs = now.getTime()
    if (!Number.isFinite(nowMs)) throw new Error('Invalid clock')
    const catalog = new Map<string, string>(), events = new Map<string, GuardianNotification>()
    for (const course of input.courses) {
      if (!address(course.id) || !address(course.revision) || typeof course.title !== 'string' || !course.title.trim() || course.title.length > 200) throw new Error('Invalid course metadata')
      const key = `${course.id}:${course.revision}`, title = course.title.trim()
      if (catalog.has(key) && catalog.get(key) !== title) throw new Error('Conflicting course metadata')
      catalog.set(key, title)
    }
    function append(kind: 'course_started' | 'course_completed', courseId: string, revision: string, at: string) {
      if (!address(courseId) || !address(revision)) throw new Error('Invalid receipt identity')
      const key = `${courseId}:${revision}`, title = catalog.get(key), ms = instant(at)
      if (!title) throw new Error('Unknown source revision')
      if (ms > nowMs) return
      const id = `${kind}:${key}`, previous = events.get(id)
      // A repeated source key is one logical event. Earliest known instant is stable
      // across replay order and timestamp formatting; title is pinned to that revision.
      if (!previous || ms < Date.parse(previous.at)) events.set(id, { id, kind, at: new Date(ms).toISOString(), courseId, revision, courseTitle: title })
    }
    for (const row of input.starts) append('course_started', row.course_id, row.revision, row.started_at)
    for (const row of input.progress) {
      if (!address(row.course_id) || !address(row.revision) || !catalog.has(`${row.course_id}:${row.revision}`)) throw new Error('Unknown progress revision')
      if (row.completed_at !== null) append('course_completed', row.course_id, row.revision, row.completed_at)
    }
    for (const event of events.values()) if (event.kind === 'course_completed') {
      const started = events.get(`course_started:${event.courseId}:${event.revision}`)
      if (started && Date.parse(started.at) > Date.parse(event.at)) throw new Error('Completion precedes start')
    }
    const week = input.lastWeek, from = date(week.from), to = date(week.to)
    const todayKst = new Date(nowMs + KST), todayStart = Date.UTC(todayKst.getUTCFullYear(), todayKst.getUTCMonth(), todayKst.getUTCDate())
    const thisMonday = todayStart - ((todayKst.getUTCDay() + 6) % 7) * DAY
    if (from !== thisMonday - 7 * DAY || to !== thisMonday - DAY || ![week.activeSeconds, week.completedCourses, week.finishedBooks, week.unitPasses].every(count)) throw new Error('Invalid report period or counts')
    for (const words of [week.exposedWords, week.independentCorrectWords]) if (!Array.isArray(words) || words.some(word => typeof word !== 'string' || !/^[a-z]+$/.test(word))) throw new Error('Invalid report evidence')
    const independentCorrectWordCount = new Set(week.independentCorrectWords).size
    // Sunday end + 09:00 on the following Monday in KST = Monday 00:00 UTC.
    const readyAt = to + DAY
    const hasEvidence = week.completedCourses > 0 || week.finishedBooks > 0 || week.activeSeconds > 0 || week.unitPasses > 0 || week.exposedWords.length > 0 || independentCorrectWordCount > 0
    if (hasEvidence && nowMs >= readyAt) {
      const id = `weekly_report:${week.from}:${week.to}`
      events.set(id, { id, kind: 'weekly_report', at: new Date(readyAt).toISOString(), from: week.from, to: week.to, completedCourses: week.completedCourses, finishedBooks: week.finishedBooks, independentCorrectWordCount })
    }
    const ordered = [...events.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    return { available: true, generatedAt: now.toISOString(), entries: ordered.slice(0, GUARDIAN_NOTIFICATION_LIMIT), truncated: ordered.length > GUARDIAN_NOTIFICATION_LIMIT }
  } catch { return unavailableGuardianNotifications(now) }
}
