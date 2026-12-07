// apps/web/src/lib/course/model.ts
// Course progress is navigation, never a second mastery scale.
export type CourseBudget = 20 | 40 | 60
export type CourseActivity = 'read' | 'syntax' | 'review' | 'listen' | 'check'
export interface CourseStep {
  id: string
  activity: CourseActivity
  materialId: string
  itemIds: string[]
  minutes: number
}
export interface CourseUnit {
  id: string
  goal: string
  wordTags: string[]
  structureTags: string[]
  steps: CourseStep[]
}
export interface CourseDefinition {
  id: string
  series: string
  volume_step: number
  title: string
  units: CourseUnit[]
}
export interface CourseEnrollment {
  course_id: string
  budget_minutes: CourseBudget
  active: boolean
}
export interface CourseOutcome {
  attempt_id: string
  course_id: string
  unit_id: string
  step_id: string
  activity: CourseActivity
  status: 'paused' | 'completed' | 'skipped'
  elapsed_ms: number
  resume: { index: number; itemId: string | null }
  /** References only. Correctness/first-response/cause remain in the activity record. */
  evidence: { itemId: string; recordId: string }[]
  revision: number
  updated_at: string
}
export interface CourseSnapshot {
  viewerId: string | null
  available: boolean
  courses: CourseDefinition[]
  enrollment: CourseEnrollment | null
  outcomes: CourseOutcome[]
}
export interface CoursePosition { unit: CourseUnit; step: CourseStep; outcome: CourseOutcome | null }

export function isCourseBudget(value: unknown): value is CourseBudget {
  return value === 20 || value === 40 || value === 60
}

export function parseCourse(value: unknown): CourseDefinition | null {
  if (!value || typeof value !== 'object') return null
  const c = value as CourseDefinition
  const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string')
  const key = (v: unknown): v is string => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(v)
  const uuid = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
  if (!key(c.id) || !key(c.series) || !Number.isInteger(c.volume_step) || c.volume_step < 0 ||
      typeof c.title !== 'string' || !c.title.trim() || !Array.isArray(c.units) || !c.units.length) return null
  const units = new Set<string>()
  for (const u of c.units) {
    if (!u || !key(u.id) || units.has(u.id) || typeof u.goal !== 'string' || !u.goal.trim() ||
        !strings(u.wordTags) || !strings(u.structureTags) || !Array.isArray(u.steps) || !u.steps.length) return null
    units.add(u.id)
    const steps = new Set<string>()
    for (const s of u.steps) {
      if (!s || !key(s.id) || steps.has(s.id) || !['read', 'syntax', 'review', 'listen', 'check'].includes(s.activity) ||
          !uuid(s.materialId) || !Array.isArray(s.itemIds) || !s.itemIds.every(uuid) || new Set(s.itemIds).size !== s.itemIds.length ||
          !Number.isInteger(s.minutes) || s.minutes < 1 || s.minutes > 60) return null
      steps.add(s.id)
    }
  }
  return c
}

/** Dates do not advance a course. Absence never creates a backlog. */
export function nextCoursePosition(course: CourseDefinition, outcomes: readonly CourseOutcome[]): CoursePosition | null {
  for (const unit of course.units) for (const step of unit.steps) {
    const matching = outcomes.filter(o => o.course_id === course.id && o.unit_id === unit.id && o.step_id === step.id)
    if (matching.some(o => o.status === 'completed' || o.status === 'skipped')) continue
    const outcome = [...matching].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] ?? null
    return { unit, step, outcome }
  }
  return null
}

export function courseBudget(budget: CourseBudget) {
  return { minutes: budget, review: 'due-only' as const, maxActivities: budget === 20 ? 3 : null,
    suggestBook: budget !== 20, suggestSyntaxSupport: budget === 60 }
}

/** The learner's scheduled activities fill slots before course suggestions. */
export function courseTodayPriority(
  weekdays: readonly number[][],
  now: Date,
  planAvailable: boolean,
): 'plan' | 'course' | 'unavailable' {
  if (!planAvailable) return 'unavailable'
  const day = new Date(now.getTime() + 9 * 3_600_000).getUTCDay() || 7
  return weekdays.some(days => days.includes(day)) ? 'plan' : 'course'
}
